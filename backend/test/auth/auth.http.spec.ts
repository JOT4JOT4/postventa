import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createHmac } from 'node:crypto';
import * as request from 'supertest';
import { AuthController } from '../../src/auth/auth.controller';
import { AuthGuard } from '../../src/auth/auth.guard';
import { AuthService } from '../../src/auth/auth.service';
import { UserRole } from '../../src/auth/auth.types';
import { RolesGuard } from '../../src/auth/roles.guard';
import { CasesController } from '../../src/cases/cases.controller';
import { CasesService } from '../../src/cases/cases.service';
import { RefundsController } from '../../src/refunds/refunds.controller';
import { RefundsService } from '../../src/refunds/refunds.service';
import { ReturnsController } from '../../src/returns/returns.controller';
import { ReturnsService } from '../../src/returns/returns.service';

const SECRET = 'rrhh-auth-test-secret-at-least-thirty-two-bytes';
const directoryUsers = [
  { employeeId: 1, name: 'Jefatura actual', roles: [UserRole.ModuleAdministrator] },
  { employeeId: 2, name: 'Analista actual', roles: [UserRole.Analyst] },
  { employeeId: 3, name: 'Asistente actual', roles: [UserRole.Assistant] },
];

function signToken(employeeId: number, overrides: Record<string, unknown> = {}, secret = SECRET): string {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    sub: employeeId,
    employeeId,
    username: `empleado${employeeId}`,
    role: 'valor-no-autorizante',
    roles: ['ROL_FORJADO'],
    source: 'db',
    iat: now,
    exp: now + 8 * 60 * 60,
    ...overrides,
  };
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signature = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

describe('SSO RRHH y autorización vigente de Postventa', () => {
  let app: INestApplication;
  const cases = {
    findAll: jest.fn().mockResolvedValue([]),
    findById: jest.fn(),
    updateStatus: jest.fn().mockResolvedValue({ id: 1, status: 'En revisión' }),
    resolve: jest.fn(),
    getHistory: jest.fn(),
  };
  const refunds = {
    create: jest.fn(),
    findForCase: jest.fn().mockResolvedValue([]),
    findById: jest.fn(),
    receiveFinanceNotification: jest.fn(),
  };
  const returns = {
    create: jest.fn().mockResolvedValue({ id: 1 }),
    findForCase: jest.fn().mockResolvedValue({ returns: [], products: [] }),
  };
  const config = {
    getOrThrow: (key: string) => {
      if (key === 'JWT_SECRET') return SECRET;
      throw new Error(`Missing config ${key}`);
    },
    get: (key: string) => ({
      RRHH_API_URL: 'http://rrhh.test',
      RRHH_MODULE_API_KEY: 'test-module-api-key'.repeat(5),
    })[key],
  };
  let directoryFetch: jest.SpyInstance;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController, CasesController, RefundsController, ReturnsController],
      providers: [
        AuthService,
        AuthGuard,
        RolesGuard,
        { provide: ConfigService, useValue: config },
        { provide: CasesService, useValue: cases },
        { provide: RefundsService, useValue: refunds },
        { provide: ReturnsService, useValue: returns },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    directoryFetch = jest.spyOn(global, 'fetch').mockImplementation(async () =>
      new Response(JSON.stringify(directoryUsers), { status: 200 }));
  });
  afterEach(() => directoryFetch.mockRestore());
  afterAll(async () => app.close());

  const bearer = (employeeId: number, overrides?: Record<string, unknown>) =>
    `Bearer ${signToken(employeeId, overrides)}`;

  it('requiere Authorization Bearer y rechaza cookie-only', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', 'postventa_session=legacy-token')
      .expect(401);
    expect(directoryFetch).not.toHaveBeenCalled();
  });

  it('valida la sesión con RRHH y usa el nombre y roles vigentes del directorio', async () => {
    const response = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', bearer(2))
      .expect(200);
    expect(response.body).toEqual({
      id: '2',
      employeeId: 2,
      username: 'empleado2',
      name: 'Analista actual',
      roles: [UserRole.Analyst],
      role: UserRole.Analyst,
    });
    expect(directoryFetch).toHaveBeenCalledWith(
      'http://rrhh.test/hr/modules/postventa/users',
      expect.objectContaining({
        headers: {
          'X-Caller-Module': 'postventa',
          'X-Module-API-Key': 'test-module-api-key'.repeat(5),
        },
      }),
    );
  });

  it('ignora los roles incluidos en el JWT y autoriza según RRHH', async () => {
    await request(app.getHttpServer())
      .get('/postventa/solicitudes')
      .set('Authorization', bearer(3))
      .expect(200);
    expect(cases.findAll).toHaveBeenCalledTimes(1);

    await request(app.getHttpServer())
      .post('/postventa/solicitudes/1/reembolsos')
      .set('Authorization', bearer(3))
      .send({ amount: '10.00' })
      .expect(403);
    expect(refunds.create).not.toHaveBeenCalled();
  });

  it('aplica las rutas operativas a Analista y delega la regla de transición al servicio', async () => {
    await request(app.getHttpServer())
      .patch('/postventa/solicitudes/1/estado')
      .set('Authorization', bearer(2))
      .send({ status: 'En revisión' })
      .expect(200);
    expect(cases.updateStatus).toHaveBeenCalledTimes(1);

    await request(app.getHttpServer())
      .patch('/postventa/solicitudes/1/estado')
      .set('Authorization', bearer(2))
      .send({ status: 'Aprobado' })
      .expect(200);
    expect(cases.updateStatus).toHaveBeenCalledTimes(2);
  });

  it('permite solo a Jefatura registrar resolución y reembolso', async () => {
    await request(app.getHttpServer())
      .post('/postventa/solicitudes/1/resolucion')
      .set('Authorization', bearer(1))
      .send({ resolution: 'Atención completada.' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/postventa/solicitudes/1/reembolsos')
      .set('Authorization', bearer(1))
      .send({ amount: '10.00' })
      .expect(201);
  });

  it.each([
    ['sub no coincide', { employeeId: 4 }],
    ['origen demo', { source: 'demo' }],
    ['empleado no numérico', { sub: '1' }],
    ['expirado', { exp: Math.floor(Date.now() / 1000) - 1 }],
    ['iat futuro', { iat: Math.floor(Date.now() / 1000) + 60 }],
    ['vigencia mayor a ocho horas', { exp: Math.floor(Date.now() / 1000) + 8 * 60 * 60 + 60 }],
  ])('rechaza JWT con %s', async (_label, claims) => {
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${signToken(1, claims)}`)
      .expect(401);
  });

  it('rechaza una firma que no corresponde al secreto de RRHH', async () => {
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${signToken(1, {}, 'another-test-secret-at-least-thirty-two-bytes')}`)
      .expect(401);
  });

  it('falla cerrado si RRHH está indisponible', async () => {
    directoryFetch.mockRejectedValue(new Error('network unavailable'));
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', bearer(1))
      .expect(503);
  });

  it('revoca acceso cuando el empleado deja de aparecer activo en RRHH', async () => {
    directoryFetch.mockImplementation(async () => new Response('[]', { status: 200 }));
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', bearer(1))
      .expect(401);
  });
});
