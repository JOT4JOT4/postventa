import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AuthGuard } from '../../src/auth/auth.guard';
import { RolesGuard } from '../../src/auth/roles.guard';
import { RefundsController } from '../../src/refunds/refunds.controller';
import { RefundsService } from '../../src/refunds/refunds.service';
import { authenticatedTestProviders } from '../auth/authenticated-test-session';

describe('Acceso de Finanzas a Postventa (contrato de reembolsos v1)', () => {
  let app: INestApplication;
  const original = process.env.FINANCE_CALLBACK_TOKEN;
  const service = { findById: jest.fn().mockResolvedValue({ id: 12 }),
    receiveFinanceNotification: jest.fn().mockResolvedValue({ id_reembolso: 12 }) };
  beforeAll(async () => {
    process.env.FINANCE_CALLBACK_TOKEN = 'token-ficticio-para-pruebas';
    const module = await Test.createTestingModule({ controllers: [RefundsController],
      providers: [AuthGuard, RolesGuard, ...authenticatedTestProviders,
        { provide: RefundsService, useValue: service }] }).compile();
    app = module.createNestApplication(); await app.init();
  });
  afterAll(async () => {
    await app.close();
    if (original === undefined) delete process.env.FINANCE_CALLBACK_TOKEN;
    else process.env.FINANCE_CALLBACK_TOKEN = original;
  });
  it('permite la consulta del contrato sin credenciales, como la hace el puente de Finanzas', async () => {
    await request(app.getHttpServer()).get('/api/postventa/reembolsos/12')
      .set('Accept', 'application/json').expect(200).expect({ id: 12 });
  });
  it('acepta el encabezado que actualmente envía Finanzas al notificar', async () => {
    await request(app.getHttpServer()).post('/api/postventa/reembolsos/12/notificacion-finanzas')
      .set('FINANCE_CALLBACK_TOKEN', 'token-ficticio-para-pruebas')
      .send({ estado: 'aprobado', id_operacion_finanzas: 'FIN-12' }).expect(200);
  });
  it('rechaza notificaciones con un token incorrecto aunque exista sesión', async () => {
    await request(app.getHttpServer()).post('/api/postventa/reembolsos/12/notificacion-finanzas')
      .set('Authorization', 'Bearer sesion-de-prueba').set('FINANCE_CALLBACK_TOKEN', 'incorrecto')
      .send({ estado: 'aprobado', id_operacion_finanzas: 'FIN-12' }).expect(401);
  });
  it('falla de forma segura si no hay token configurado', async () => {
    delete process.env.FINANCE_CALLBACK_TOKEN;
    await request(app.getHttpServer()).post('/api/postventa/reembolsos/12/notificacion-finanzas')
      .set('FINANCE_CALLBACK_TOKEN', 'token-ficticio-para-pruebas')
      .send({ estado: 'aprobado', id_operacion_finanzas: 'FIN-12' }).expect(503);
    process.env.FINANCE_CALLBACK_TOKEN = 'token-ficticio-para-pruebas';
  });
});
