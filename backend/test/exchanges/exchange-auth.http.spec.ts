
import {
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createHmac } from 'node:crypto';
import * as request from 'supertest';

import { AuthController } from '../../src/auth/auth.controller';
import { AuthService } from '../../src/auth/auth.service';
import { AuthGuard } from '../../src/auth/auth.guard';
import { RolesGuard } from '../../src/auth/roles.guard';

import {
  UserRole,
} from '../../src/auth/auth.types';

import { ExchangesController } from '../../src/exchanges/exchanges.controller';
import { ExchangesService } from '../../src/exchanges/exchanges.service';

import {
  ExchangeRegistrationController,
} from '../../src/exchanges/exchange-registration.controller';

import {
  ExchangeRegistrationService,
} from '../../src/exchanges/exchange-registration.service';

const SECRET = 'exchange-test-secret-at-least-thirty-two-bytes';

function signToken(employeeId: number): string {

  const header = Buffer.from(
    JSON.stringify({
      alg: 'HS256',
      typ: 'JWT',
    }),
  ).toString('base64url');

  const payload = Buffer.from(
    JSON.stringify({
      sub: employeeId,
      employeeId,
      username: `empleado${employeeId}`,
      role: 'no-autoritativo',
      roles: ['ROL_FORJADO'],
      source: 'db',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 8 * 60 * 60,
    }),
  ).toString('base64url');

  const signature = createHmac('sha256', SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url');

  return `${header}.${payload}.${signature}`;
}

describe('HU-08 / HU-09: autenticación y permisos', () => {

  let app: INestApplication;

  const input = {
    replacementProductId: 1,
    justification: 'Producto defectuoso',
  };

  const product = {
    productId: 1,
    productName: 'LEGO Technic',
    sku: 'LEGO-001',
    active: true,
    warehouses: [],
  };

  const exchange = {
    id: 8,
    caseId: 15,
    replacementProductId: 1,
    justification: input.justification,
    returnId: 30,
    originalProductId: 1,
    quantity: 2,
    status: 'Pendiente de despacho',
  };

  const exchanges = {
    findAvailability: jest.fn()
      .mockResolvedValue(product),
  };

  const registration = {
    create: jest.fn()
      .mockResolvedValue(exchange),

    findByCase: jest.fn()
      .mockResolvedValue([exchange]),
  };

  const config = {
    getOrThrow: (key: string) => {
      if (key === 'JWT_SECRET') {
        return SECRET;
      }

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
      controllers: [
        AuthController,
        ExchangesController,
        ExchangeRegistrationController,
      ],

      providers: [
        AuthService,
        AuthGuard,
        RolesGuard,

        {
          provide: ConfigService,
          useValue: config,
        },

        {
          provide: ExchangesService,
          useValue: exchanges,
        },

        {
          provide: ExchangeRegistrationService,
          useValue: registration,
        },
      ],
    }).compile();

    app = module.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    directoryFetch = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify([
      { employeeId: 1, name: 'Jefatura', roles: [UserRole.ModuleAdministrator] },
      { employeeId: 2, name: 'Analista', roles: [UserRole.Analyst] },
      { employeeId: 3, name: 'Asistente', roles: [UserRole.Assistant] },
    ]), { status: 200 }));
  });

  afterEach(() => directoryFetch.mockRestore());

  afterAll(async () => {
    await app.close();
  });

  const createSession = (employeeId: number) => signToken(employeeId);

  const routes = [
    {
      method: 'get' as const,
      path: '/postventa/productos/1/disponibilidad',
    },
    {
      method: 'get' as const,
      path: '/postventa/casos/15/cambios',
    },
    {
      method: 'post' as const,
      path: '/postventa/casos/15/cambios',
    },
  ];

  function callRoute(
    method: 'get' | 'post',
    path: string,
  ) {
    const call = request(app.getHttpServer())[method](path);

    return method === 'post'
      ? call.send(input)
      : call;
  }

  function expectNoServiceCalls() {
    expect(exchanges.findAvailability)
      .not.toHaveBeenCalled();

    expect(registration.findByCase)
      .not.toHaveBeenCalled();

    expect(registration.create)
      .not.toHaveBeenCalled();
  }

  // 1. Solicitudes sin autenticación.

  it.each(routes)(
    'rechaza $method $path sin sesión',
    async ({ method, path }) => {

      await callRoute(method, path)
        .expect(401);

      expectNoServiceCalls();
    },
  );

  // 2. Sesiones inválidas.

  it.each(routes)(
    'rechaza $method $path con una sesión inválida',
    async ({ method, path }) => {

      await callRoute(method, path)
        .set('Authorization', 'Bearer token-invalido')
        .expect(401);

      expectNoServiceCalls();
    },
  );

  // 3. Consulta de disponibilidad por rol.

  it.each([
    [1, UserRole.ModuleAdministrator],
    [2, UserRole.Analyst],
    [3, UserRole.Assistant],
  ])(
    'permite consultar disponibilidad a %s',
    async (employeeId) => {

      const token = createSession(employeeId as number);

      const response = await request(app.getHttpServer())
        .get('/postventa/productos/1/disponibilidad')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toEqual(product);

      expect(exchanges.findAvailability)
        .toHaveBeenCalledWith(1);
    },
  );

  // 4. Consulta de cambios por rol.

  it.each([
    [1, UserRole.ModuleAdministrator],
    [2, UserRole.Analyst],
    [3, UserRole.Assistant],
  ])(
    'permite consultar cambios a %s',
    async (employeeId) => {

      const token = createSession(employeeId as number);

      const response = await request(app.getHttpServer())
        .get('/postventa/casos/15/cambios')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toEqual([exchange]);

      expect(registration.findByCase)
        .toHaveBeenCalledWith(15);

      expect(registration.create)
        .not.toHaveBeenCalled();
    },
  );

  // 5. Registro por roles autorizados.

  it.each([
    [1, UserRole.ModuleAdministrator],
  ])(
    'permite registrar cambios a %s',
    async (employeeId) => {

      const token = createSession(employeeId as number);

      const response = await request(app.getHttpServer())
        .post('/postventa/casos/15/cambios')
        .set('Authorization', `Bearer ${token}`)
        .send(input)
        .expect(201);

      expect(response.body).toEqual(exchange);

      expect(registration.create)
        .toHaveBeenCalledTimes(1);

      expect(registration.create)
        .toHaveBeenCalledWith(
          15,
          expect.objectContaining(input),
        );
    },
  );

  // 6. Registro rechazado para Asistente.

  it('impide al Asistente registrar cambios', async () => {

    const token = createSession(3);

    await request(app.getHttpServer())
      .post('/postventa/casos/15/cambios')
      .set('Authorization', `Bearer ${token}`)
      .send(input)
      .expect(403);

    expectNoServiceCalls();
  });
});
