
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
  ALL_USER_ROLES,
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

function signToken(role: UserRole): string {

  const header = Buffer.from(
    JSON.stringify({
      alg: 'HS256',
      typ: 'JWT',
    }),
  ).toString('base64url');

  const payload = Buffer.from(
    JSON.stringify({
      sub: 'exchange-test-user',
      name: 'Usuario de prueba',
      role,
      exp: Math.floor(Date.now() / 1000) + 300,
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
      if (key === 'SSO_JWT_SECRET') {
        return SECRET;
      }

      throw new Error(`Missing config ${key}`);
    },

    get: () => undefined,
  };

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
  });

  afterAll(async () => {
    await app.close();
  });

  async function createSession(
    role: UserRole,
  ): Promise<string> {

    const response = await request(app.getHttpServer())
      .post('/auth/session')
      .send({
        token: signToken(role),
      })
      .expect(200);

    const setCookie = response.headers['set-cookie'];

    const cookie = Array.isArray(setCookie)
      ? setCookie[0]
      : setCookie;

    if (!cookie) {
      throw new Error(
        'No se emitió la cookie de sesión.',
      );
    }

    return cookie.split(';')[0];
  }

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
        .set(
          'Cookie',
          'postventa_session=token-invalido',
        )
        .expect(401);

      expectNoServiceCalls();
    },
  );

  // 3. Consulta de disponibilidad por rol.

  it.each(ALL_USER_ROLES)(
    'permite consultar disponibilidad a %s',
    async (role) => {

      const cookie = await createSession(role);

      const response = await request(app.getHttpServer())
        .get('/postventa/productos/1/disponibilidad')
        .set('Cookie', cookie)
        .expect(200);

      expect(response.body).toEqual(product);

      expect(exchanges.findAvailability)
        .toHaveBeenCalledWith(1);
    },
  );

  // 4. Consulta de cambios por rol.

  it.each(ALL_USER_ROLES)(
    'permite consultar cambios a %s',
    async (role) => {

      const cookie = await createSession(role);

      const response = await request(app.getHttpServer())
        .get('/postventa/casos/15/cambios')
        .set('Cookie', cookie)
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
    UserRole.Administrator,
    UserRole.Coordinator,
  ])(
    'permite registrar cambios a %s',
    async (role) => {

      const cookie = await createSession(role);

      const response = await request(app.getHttpServer())
        .post('/postventa/casos/15/cambios')
        .set('Cookie', cookie)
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

  // 6. Registro rechazado para Operador.

  it('impide al Operador registrar cambios', async () => {

    const cookie = await createSession(
      UserRole.Operator,
    );

    await request(app.getHttpServer())
      .post('/postventa/casos/15/cambios')
      .set('Cookie', cookie)
      .send(input)
      .expect(403);

    expectNoServiceCalls();
  });
});
