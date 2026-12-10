import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AuthGuard } from '../../src/auth/auth.guard';
import { RolesGuard } from '../../src/auth/roles.guard';
import { CasesController } from '../../src/cases/cases.controller';
import { CasesService } from '../../src/cases/cases.service';
import { authenticatedTestProviders, installAuthenticatedTestSession } from '../auth/authenticated-test-session';
import { databaseSuite, openTestDatabase, closeTestDatabase } from '../requests/database-fixture';
import { createSharedFixture } from '../requests/shared-schema.fixture';

databaseSuite('HU-13: búsqueda y filtros de casos con PostgreSQL', () => {
  let db: DataSource;
  let app: INestApplication;
  let openExchange: number;
  let reviewExchange: number;
  let reviewReturn: number;
  let withoutType: number;

  async function insertCase(sale: number, customer: number, status: string, type?: string, date?: string) {
    const [row]: { id_reclamo: number }[] = await db.query(`INSERT INTO reclamo(id_venta, id_cliente, motivo, estado)
      VALUES ($1, $2, 'Motivo ficticio de búsqueda', $3) RETURNING id_reclamo`, [sale, customer, status]);
    if (type) {
      await db.query(`INSERT INTO postventa_registro(id_reclamo, tipo, fecha_registro) VALUES ($1, $2, $3)`,
        [row.id_reclamo, type, date]);
    }
    return row.id_reclamo;
  }

  async function listIds(query: Record<string, string | number> = {}) {
    const res = await request(app.getHttpServer()).get('/postventa/solicitudes').query(query).expect(200);
    return (res.body as { id: number }[]).map(item => item.id);
  }

  beforeAll(async () => {
    db = await openTestDatabase('hu13_search');
    await createSharedFixture(db);
    await db.runMigrations();
    const module = await Test.createTestingModule({
      controllers: [CasesController],
      providers: [CasesService, AuthGuard, RolesGuard, ...authenticatedTestProviders,
        { provide: DataSource, useValue: db }],
    }).compile();
    app = module.createNestApplication();
    installAuthenticatedTestSession(app);
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    openExchange = await insertCase(10, 20, 'Abierto', 'Cambio', '2026-10-20T10:00:00Z');
    reviewExchange = await insertCase(11, 21, 'En revisión', 'Cambio', '2026-10-21T10:00:00Z');
    reviewReturn = await insertCase(12, 20, 'En revisión', 'Devolución', '2026-10-22T10:00:00Z');
    withoutType = await insertCase(10, 20, 'Abierto');
  });

  afterAll(async () => {
    if (app) await app.close();
    await closeTestDatabase(db);
  });

  it('sin criterios devuelve todos los casos en el orden de HU-12', async () => {
    expect(await listIds()).toEqual([reviewReturn, reviewExchange, openExchange, withoutType]);
  });

  it('busca por identificador y devuelve solo ese caso con sus datos', async () => {
    const res = await request(app.getHttpServer()).get('/postventa/solicitudes')
      .query({ id: reviewExchange }).expect(200);
    expect(res.body).toEqual([{ id: reviewExchange, type: 'Cambio', status: 'En revisión',
      createdAt: '2026-10-21T10:00:00.000Z', purchaseId: 11, customerId: 21 }]);
    expect(await listIds({ id: 2147483647 })).toEqual([]);
  });

  it('filtra por tipo y excluye casos sin tipo registrado', async () => {
    expect(await listIds({ type: 'Cambio' })).toEqual([reviewExchange, openExchange]);
    expect(await listIds({ type: 'Reembolso' })).toEqual([]);
  });

  it('filtra por estado, incluidos casos sin tipo registrado', async () => {
    expect(await listIds({ status: 'En revisión' })).toEqual([reviewReturn, reviewExchange]);
    expect(await listIds({ status: 'Abierto' })).toEqual([openExchange, withoutType]);
  });

  it('combina criterios y cada resultado cumple todos', async () => {
    const res = await request(app.getHttpServer()).get('/postventa/solicitudes')
      .query({ type: 'Cambio', status: 'En revisión' }).expect(200);
    expect(res.body.map((item: { id: number }) => item.id)).toEqual([reviewExchange]);
    for (const item of res.body) expect(item).toMatchObject({ type: 'Cambio', status: 'En revisión' });
    expect(await listIds({ id: openExchange, type: 'Cambio', status: 'Abierto' })).toEqual([openExchange]);
    expect(await listIds({ id: openExchange, status: 'En revisión' })).toEqual([]);
    expect(await listIds({ type: 'Devolución', status: 'Abierto' })).toEqual([]);
  });

  it('refleja cambios de estado guardados en la BD', async () => {
    await db.query(`UPDATE reclamo SET estado = 'Rechazado' WHERE id_reclamo = $1`, [openExchange]);
    expect(await listIds({ status: 'Rechazado' })).toEqual([openExchange]);
    expect(await listIds({ type: 'Cambio', status: 'Abierto' })).toEqual([]);
  });

  it('responde 400 en español ante un criterio inválido', async () => {
    const res = await request(app.getHttpServer()).get('/postventa/solicitudes')
      .query({ status: 'Pendiente' }).expect(400);
    expect(res.body.message).toContain('El estado indicado no es válido');
  });
});
