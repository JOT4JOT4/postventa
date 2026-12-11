import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AuthGuard } from '../../src/auth/auth.guard';
import { RolesGuard } from '../../src/auth/roles.guard';
import { RefundsController } from '../../src/refunds/refunds.controller';
import { RefundsService } from '../../src/refunds/refunds.service';
import { authenticatedTestProviders } from '../auth/authenticated-test-session';

describe('Acceso autenticado de Finanzas a Postventa', () => {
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
  it('no permite consulta anónima', async () => {
    await request(app.getHttpServer()).get('/api/postventa/reembolsos/12').expect(401);
  });
  it.each(['FINANCE_CALLBACK_TOKEN', 'x-finance-callback-token'])('acepta consulta con %s', async header => {
    await request(app.getHttpServer()).get('/api/postventa/reembolsos/12')
      .set(header, 'token-ficticio-para-pruebas').expect(200);
  });
  it('acepta el encabezado que actualmente envía Finanzas al notificar', async () => {
    await request(app.getHttpServer()).post('/api/postventa/reembolsos/12/notificacion-finanzas')
      .set('FINANCE_CALLBACK_TOKEN', 'token-ficticio-para-pruebas')
      .send({ estado: 'aprobado', id_operacion_finanzas: 'FIN-12' }).expect(200);
  });
  it('no permite sustituir un token inválido por una sesión válida', async () => {
    await request(app.getHttpServer()).get('/api/postventa/reembolsos/12')
      .set('Cookie', 'postventa_session=sesion-de-prueba').set('FINANCE_CALLBACK_TOKEN', 'incorrecto').expect(401);
  });
  it('conserva el acceso por sesión de usuario', async () => {
    await request(app.getHttpServer()).get('/api/postventa/reembolsos/12')
      .set('Cookie', 'postventa_session=sesion-de-prueba').expect(200);
  });
  it('falla de forma segura si no hay token configurado', async () => {
    delete process.env.FINANCE_CALLBACK_TOKEN;
    await request(app.getHttpServer()).get('/api/postventa/reembolsos/12')
      .set('FINANCE_CALLBACK_TOKEN', 'token-ficticio-para-pruebas').expect(503);
    process.env.FINANCE_CALLBACK_TOKEN = 'token-ficticio-para-pruebas';
  });
});
