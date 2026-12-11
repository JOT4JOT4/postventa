import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AuthGuard } from '../../src/auth/auth.guard';
import { AuthService } from '../../src/auth/auth.service';
import { AuthenticatedUser, UserRole } from '../../src/auth/auth.types';
import { RolesGuard } from '../../src/auth/roles.guard';
import { CasesController } from '../../src/cases/cases.controller';
import { CasesService } from '../../src/cases/cases.service';
import { DatabasePurchaseGateway } from '../../src/requests/database-purchase.gateway';
import { PurchaseGateway } from '../../src/requests/request.types';
import { RequestsController } from '../../src/requests/requests.controller';
import { RequestsService } from '../../src/requests/requests.service';
import { databaseSuite, openTestDatabase, closeTestDatabase } from '../requests/database-fixture';
import { createSharedFixture } from '../requests/shared-schema.fixture';
import { validInput } from '../requests/fixtures';

const users: Record<string, AuthenticatedUser> = {
  assistant: { id: '3', employeeId: 3, username: 'asistente', name: 'Asistente de prueba', role: UserRole.Assistant, roles: [UserRole.Assistant] },
  manager: { id: '1', employeeId: 1, username: 'jefatura', name: 'Jefatura de prueba', role: UserRole.ModuleAdministrator, roles: [UserRole.ModuleAdministrator] },
};
const session = (key: string) => `Bearer ${key}`;

databaseSuite('HU-15: historial con fecha y usuario en PostgreSQL', () => {
  let db: DataSource;
  let app: INestApplication;

  beforeAll(async () => {
    db = await openTestDatabase('hu15_history');
    await createSharedFixture(db);
    await db.runMigrations();
    const module = await Test.createTestingModule({
      controllers: [RequestsController, CasesController],
      providers: [RequestsService, CasesService, AuthGuard, RolesGuard,
        { provide: AuthService, useValue: { authenticateToken: (key: string) => users[key.replace(/^test-/, '')] } },
        { provide: DataSource, useValue: db },
        { provide: PurchaseGateway, useValue: new DatabasePurchaseGateway(db) }],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
    await closeTestDatabase(db);
  });

  it('registra quién creó el caso y quién hizo cada cambio, con su fecha', async () => {
    const created = await request(app.getHttpServer()).post('/postventa/solicitudes')
      .set('Authorization', session('test-assistant')).send(validInput).expect(201);
    const base = `/postventa/solicitudes/${created.body.id}`;
    await request(app.getHttpServer()).patch(`${base}/estado`).set('Authorization', session('test-manager'))
      .send({ status: 'En revisión' }).expect(200);
    await request(app.getHttpServer()).patch(`${base}/estado`).set('Authorization', session('test-manager'))
      .send({ status: 'Rechazado', note: 'Antecedentes insuficientes.' }).expect(200);

    const history = await request(app.getHttpServer()).get(`${base}/historial`)
      .set('Authorization', session('test-assistant')).expect(200);
    expect(history.body).toMatchObject([
      { previousStatus: null, newStatus: 'Abierto', userId: '3', userName: 'Asistente de prueba' },
      { previousStatus: 'Abierto', newStatus: 'En revisión', userId: '1', userName: 'Jefatura de prueba' },
      { previousStatus: 'En revisión', newStatus: 'Rechazado', userId: '1', userName: 'Jefatura de prueba' },
    ]);
    const dates = history.body.map((entry: { changedAt: string }) => new Date(entry.changedAt).getTime());
    expect(dates.every((value: number) => Number.isFinite(value))).toBe(true);
    expect([...dates].sort((a, b) => a - b)).toEqual(dates);

    const stored = await db.query(`SELECT usuario_id, usuario_nombre FROM historial
      WHERE id_reclamo=$1 ORDER BY id_historial`, [created.body.id]);
    expect(stored.map((row: { usuario_id: string }) => row.usuario_id)).toEqual(['3', '1', '1']);
  });

  it('conserva sin usuario los registros anteriores a HU-15', async () => {
    const [row] = await db.query(`INSERT INTO reclamo(id_venta,id_cliente,motivo,estado)
      VALUES (10,20,'Caso previo ficticio','Abierto') RETURNING id_reclamo`);
    await db.query(`INSERT INTO historial(id_reclamo,estado_anterior,estado_nuevo,nota)
      VALUES ($1,NULL,'Abierto','Registro previo')`, [row.id_reclamo]);
    const history = await request(app.getHttpServer()).get(`/postventa/solicitudes/${row.id_reclamo}/historial`)
      .set('Authorization', session('test-assistant')).expect(200);
    expect(history.body).toEqual([expect.objectContaining({ userId: null, userName: null })]);
  });

  it('la migración crea columnas varchar(255) opcionales y su reversión las elimina', async () => {
    const historicalDb = await openTestDatabase('hu15_migration', 1797100000000);
    try {
      await createSharedFixture(historicalDb);
      await historicalDb.runMigrations();
      const columns = () => historicalDb.query(`SELECT column_name, data_type, character_maximum_length, is_nullable
        FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='postventa_historial'
        AND column_name IN ('usuario_id','usuario_nombre') ORDER BY column_name`);
      const expected = { data_type: 'character varying', character_maximum_length: 255, is_nullable: 'YES' };
      expect(await columns()).toEqual([
        { column_name: 'usuario_id', ...expected }, { column_name: 'usuario_nombre', ...expected },
      ]);

      await historicalDb.undoLastMigration();
      expect(await columns()).toEqual([]);
      await historicalDb.runMigrations();
      expect(await columns()).toHaveLength(2);
    } finally {
      await closeTestDatabase(historicalDb);
    }
  });
});
