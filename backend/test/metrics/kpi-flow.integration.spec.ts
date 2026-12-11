import { prepareCompletedExchange } from './exchange-completion.fixture';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AuthGuard } from '../../src/auth/auth.guard';
import { CasesController } from '../../src/cases/cases.controller';
import { CasesService } from '../../src/cases/cases.service';
import { RolesGuard } from '../../src/auth/roles.guard';
import { RequestsController } from '../../src/requests/requests.controller';
import { RequestsService } from '../../src/requests/requests.service';
import { DatabasePurchaseGateway } from '../../src/requests/database-purchase.gateway';
import { PurchaseGateway, RequestType } from '../../src/requests/request.types';
import { ReturnsController } from '../../src/returns/returns.controller';
import { ReturnsService } from '../../src/returns/returns.service';
import { RefundsController } from '../../src/refunds/refunds.controller';
import { RefundsService } from '../../src/refunds/refunds.service';
import { FinanceRefundPublisher } from '../../src/refunds/finance-refund.publisher';
import { databaseSuite, closeTestDatabase } from '../requests/database-fixture';
import { kpiView, prepareKpiDatabase, readKpiCase, registerKpiCase } from './kpi-fixture';
import { authenticatedTestProviders, installAuthenticatedTestSession } from '../auth/authenticated-test-session';

databaseSuite('HU-18: información persistida desde el flujo HTTP hasta la fuente KPI', () => {
  let db: DataSource;
  let app: INestApplication;
  beforeAll(async () => {
    db = await prepareKpiDatabase('kpi_flow');
    const module = await Test.createTestingModule({
      controllers: [RequestsController, CasesController, ReturnsController, RefundsController],
      providers: [RequestsService, CasesService, ReturnsService, RefundsService, FinanceRefundPublisher,
        { provide: DataSource, useValue: db },
        { provide: PurchaseGateway, useValue: new DatabasePurchaseGateway(db) },
        AuthGuard,
        RolesGuard,
        ...authenticatedTestProviders],
    }).compile();
    app = module.createNestApplication();
    installAuthenticatedTestSession(app);
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
  });
  afterAll(async () => {
    if (app) await app.close();
    await closeTestDatabase(db);
  });

  it.each(Object.values(RequestType))('conserva fechas, tipo, estados y resultado del caso %s', async type => {
    const created = await request(app.getHttpServer()).post('/postventa/solicitudes').send({
      purchaseId: 10, purchaseItemIds: [30, 31], type, reason: 'Solicitud ficticia para indicadores',
    }).expect(201);
    const id = created.body.id;
    const path = `/postventa/solicitudes/${id}`;
    expect(await readKpiCase(db, id)).toMatchObject({ tipo_solicitud: type,
      estado_actual: 'Abierto', caso_terminal: false, fecha_termino: null,
      resultado_final: null, observaciones_datos: [], datos_completos: true });
    expect(await db.query(`SELECT h.fecha_cambio=m.fecha_registro AS iguales
      FROM historial h JOIN registro m USING(id_reclamo)
      WHERE h.id_reclamo=$1 AND h.estado_anterior IS NULL`, [id])).toEqual([{ iguales: true }]);
    await request(app.getHttpServer()).patch(`${path}/estado`).send({ status: 'En revisión' }).expect(200);
    await request(app.getHttpServer()).patch(`${path}/estado`).send({ status: 'Aprobado' }).expect(200);
    if (type === RequestType.Return || type === RequestType.Exchange) {
      await request(app.getHttpServer()).post(`${path}/devoluciones`).send({
        purchaseItemId: 30, quantity: 1, returnDate: '2026-12-08', reason: 'Producto ficticio incompleto',
      }).expect(201);
    }
    if (type === RequestType.Return || type === RequestType.Refund) {
      await request(app.getHttpServer()).post(`${path}/reembolsos`).send({ amount: '1234' }).expect(201);
    }
    if (type === RequestType.Exchange) {
      await prepareCompletedExchange(db, id);
    }
    const previousConfirmation = process.env.POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED;
    try {
      if (type === RequestType.Exchange) process.env.POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED = 'true';
      await request(app.getHttpServer()).patch(`${path}/estado`).send({ status: 'Cerrado' }).expect(200);
    } finally {
      if (previousConfirmation === undefined) delete process.env.POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED;
      else process.env.POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED = previousConfirmation;
    }
    expect((await readKpiCase(db, id)).observaciones_datos).toEqual(['sin_resultado_final']);
    await request(app.getHttpServer()).post(`${path}/resolucion`)
      .send({ resolution: 'Resultado final ficticio registrado por el encargado' }).expect(201);
    const row = await readKpiCase(db, id);
    expect(row).toMatchObject({ id_reclamo: id, id_venta: 10, id_cliente: 20,
      tipo_solicitud: type, estado_actual: 'Cerrado', estado_final: 'Cerrado', caso_terminal: true,
      resultado_final: 'Resultado final ficticio registrado por el encargado',
      observaciones_datos: [], datos_completos: true, cantidad_eventos: '4' });
    for (const field of ['fecha_registro', 'fecha_primera_revision', 'fecha_aprobacion',
      'fecha_cierre', 'fecha_termino', 'fecha_registro_resolucion']) expect(row[field]).toBeInstanceOf(Date);
    expect(await db.query(`SELECT fecha_registro<=fecha_primera_revision
      AND fecha_primera_revision<=fecha_aprobacion AND fecha_aprobacion<=fecha_cierre
      AND fecha_cierre<=fecha_registro_resolucion AS cronologia FROM ${kpiView(db)} WHERE id_reclamo=$1`,
    [id])).toEqual([{ cronologia: true }]);
    expect(row.fecha_rechazo).toBeNull();
    if (type === RequestType.Return) {
      expect(row).toMatchObject({ cantidad_devuelta: 1, id_producto_devuelto: 40,
        monto_solicitado_reembolso: '1234.00', estado_reembolso: 'Pendiente' });
      expect(row.fecha_solicitud_reembolso).toBeInstanceOf(Date);
    }
    expect(await db.query(`SELECT count(*) FROM ${kpiView(db)} WHERE id_reclamo=$1`, [id]))
      .toEqual([{ count: '1' }]);
  });

  it('distingue rechazo, término del caso y registro posterior de la resolución', async () => {
    const created = await registerKpiCase(db);
    const path = `/postventa/solicitudes/${created.id}`;
    await request(app.getHttpServer()).patch(`${path}/estado`)
      .send({ status: 'Rechazado', note: 'Rechazo ficticio justificado' }).expect(200);
    await request(app.getHttpServer()).post(`${path}/resolucion`)
      .send({ resolution: 'Rechazo comunicado al cliente ficticio' }).expect(201);
    expect(await readKpiCase(db, created.id)).toMatchObject({ estado_final: 'Rechazado',
      fecha_cierre: null, fecha_rechazo: expect.any(Date), fecha_termino: expect.any(Date), datos_completos: true });
    await db.destroy();
    await db.initialize();
    expect((await readKpiCase(db, created.id)).resultado_final).toBe('Rechazo comunicado al cliente ficticio');
  });
});
