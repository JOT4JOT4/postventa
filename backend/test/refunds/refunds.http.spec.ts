import { ConflictException, INestApplication, NotFoundException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AuthGuard } from '../../src/auth/auth.guard';
import { RolesGuard } from '../../src/auth/roles.guard';
import { RefundsController } from '../../src/refunds/refunds.controller';
import { RefundsService } from '../../src/refunds/refunds.service';
import { authenticatedTestProviders, installAuthenticatedTestSession } from '../auth/authenticated-test-session';

describe('HU-10: contrato HTTP de solicitudes de reembolso', () => {
  let app: INestApplication;
  const service = {
    create: jest.fn(), findForCase: jest.fn(), findById: jest.fn(), receiveFinanceNotification: jest.fn(),
  };
  const path = '/postventa/solicitudes/7/reembolsos';
  const refundPath = '/api/postventa/reembolsos/12';
  const notificationPath = `${refundPath}/notificacion-finanzas`;
  const originalFinanceToken = process.env.FINANCE_CALLBACK_TOKEN;
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [RefundsController],
      providers: [
        { provide: RefundsService, useValue: service },
        AuthGuard,
        RolesGuard,
        ...authenticatedTestProviders,
      ],
    }).compile();
    app = module.createNestApplication();
    installAuthenticatedTestSession(app);
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.FINANCE_CALLBACK_TOKEN = 'test-finance-callback-token';
    service.create.mockResolvedValue({ id: 1, caseId: 7, amount: '10.00', status: 'Pendiente' });
    service.findForCase.mockResolvedValue([]);
    service.findById.mockResolvedValue({ id: 12, id_venta: 3001, id_pedido: 9001 });
    service.receiveFinanceNotification.mockImplementation(async (id, input) => ({
      id_reembolso: id,
      estado: input.estado === 'aprobado' ? 'Aprobado' : 'Rechazado',
      id_operacion_finanzas: input.id_operacion_finanzas,
    }));
  });
  afterAll(async () => {
    await app.close();
    if (originalFinanceToken === undefined) delete process.env.FINANCE_CALLBACK_TOKEN;
    else process.env.FINANCE_CALLBACK_TOKEN = originalFinanceToken;
  });

  it.each(['1', '1500', '9999999999999'])('acepta un monto entero en CLP: %s', async amount => {
    await request(app.getHttpServer()).post(path).send({ amount }).expect(201);
    expect(service.create).toHaveBeenCalledWith(7, expect.objectContaining({ amount }));
  });

  it('recorta espacios antes de registrar el monto', async () => {
    await request(app.getHttpServer()).post(path).send({ amount: ' 10 ' }).expect(201);
    expect(service.create).toHaveBeenCalledWith(7, expect.objectContaining({ amount: '10' }));
  });

  it.each(['0', '0.00', '0.01', '1.50', '10.00', '-1', '', ' ', '1.001', '1e3', '1,50', 'NaN', 'Infinity',
    '10000000000000', 10, null, true, ['1']])('rechaza monto inválido %j antes de persistir', async amount => {
    await request(app.getHttpServer()).post(path).send({ amount }).expect(400);
    expect(service.create).not.toHaveBeenCalled();
  });

  it.each([{ status: 'Aprobado' }, { customerId: 99 }, { purchaseId: 99 }, { caseId: 99 }])(
    'rechaza referencias o estado impuestos por el navegador: %j', async extra => {
      await request(app.getHttpServer()).post(path).send({ amount: '10', ...extra }).expect(400);
      expect(service.create).not.toHaveBeenCalled();
    },
  );

  it.each(['0', '-1', '2147483648', 'abc'])('rechaza el identificador de caso %s', async id => {
    const invalidPath = `/postventa/solicitudes/${id}/reembolsos`;
    await request(app.getHttpServer()).get(invalidPath).expect(400);
    await request(app.getHttpServer()).post(invalidPath).send({ amount: '10' }).expect(400);
    expect(service.create).not.toHaveBeenCalled();
    expect(service.findForCase).not.toHaveBeenCalled();
  });

  it('exige monto y permite consultar un caso sin reembolso', async () => {
    await request(app.getHttpServer()).post(path).send({}).expect(400);
    const response = await request(app.getHttpServer()).get(path).expect(200);
    expect(response.body).toEqual([]);
  });

  it('conserva el 409 cuando el caso ya tiene una solicitud', async () => {
    service.create.mockRejectedValueOnce(new ConflictException('El caso ya tiene un reembolso.'));
    await request(app.getHttpServer()).post(path).send({ amount: '10' }).expect(409);
  });

  it('conserva el 404 de un caso inexistente', async () => {
    service.findForCase.mockRejectedValueOnce(new NotFoundException('El caso no existe.'));
    await request(app.getHttpServer()).get(path).expect(404);
  });

  it('consulta un reembolso por ID en la ruta API propuesta', async () => {
    const response = await request(app.getHttpServer()).get(refundPath).expect(200);
    expect(response.body).toMatchObject({ id: 12, id_venta: 3001, id_pedido: 9001 });
    expect(service.findById).toHaveBeenCalledWith(12);
  });

  it.each(['0', '-1', '2147483648', 'abc'])('rechaza ID de reembolso inválido: %s', async id => {
    await request(app.getHttpServer()).get(`/api/postventa/reembolsos/${id}`).expect(400);
    expect(service.findById).not.toHaveBeenCalled();
  });

  it('conserva el 404 cuando el reembolso no existe', async () => {
    service.findById.mockRejectedValueOnce(new NotFoundException('El reembolso no existe.'));
    await request(app.getHttpServer()).get(refundPath).expect(404);
  });

  it('recibe un resultado de Finanzas autenticado y devuelve el estado persistido', async () => {
    const response = await request(app.getHttpServer())
      .post(notificationPath)
      .set('x-finance-callback-token', 'test-finance-callback-token')
      .send({ estado: 'aprobado', id_operacion_finanzas: 'FIN-12345' })
      .expect(200);
    expect(response.body).toEqual({
      id_reembolso: 12, estado: 'Aprobado', id_operacion_finanzas: 'FIN-12345',
    });
    expect(service.receiveFinanceNotification).toHaveBeenCalledWith(12, {
      estado: 'aprobado', id_operacion_finanzas: 'FIN-12345',
    });
  });

  it('rechaza notificaciones sin el token compartido', async () => {
    await request(app.getHttpServer())
      .post(notificationPath)
      .send({ estado: 'aprobado', id_operacion_finanzas: 'FIN-12345' })
      .expect(401);
    expect(service.receiveFinanceNotification).not.toHaveBeenCalled();
  });

  it('rechaza estados financieros ajenos al contrato', async () => {
    await request(app.getHttpServer())
      .post(notificationPath)
      .set('x-finance-callback-token', 'test-finance-callback-token')
      .send({ estado: 'ejecutado', id_operacion_finanzas: 'FIN-12345' })
      .expect(400);
    expect(service.receiveFinanceNotification).not.toHaveBeenCalled();
  });
});
