import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createHmac } from 'node:crypto';
import * as request from 'supertest';
import { AuthController } from '../../src/auth/auth.controller';
import { AuthGuard } from '../../src/auth/auth.guard';
import { AuthService } from '../../src/auth/auth.service';
import { RolesGuard } from '../../src/auth/roles.guard';
import { UserRole } from '../../src/auth/auth.types';
import { PowerBIController } from '../../src/powerbi/powerbi.controller';
import { PowerBIService } from '../../src/powerbi/powerbi.service';

const SECRET = 'powerbi-test-secret-at-least-thirty-two-bytes';

function signToken(role: UserRole): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    sub: 'powerbi-test-user',
    name: 'Usuario de prueba',
    role,
    exp: Math.floor(Date.now() / 1000) + 300,
  })).toString('base64url');
  const signature = createHmac('sha256', SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${signature}`;
}

describe('Power BI Embedded: autenticación y permisos', () => {
  let app: INestApplication;
  const powerBI = {
    getEmbedConfig: jest.fn().mockResolvedValue({
      id: 'report-id',
      embedUrl: 'https://app.powerbi.com/reportEmbed?reportId=report-id',
      embedToken: 'short-lived-test-token',
      tokenType: 'Embed',
      expiration: '2026-12-10T21:00:00Z',
    }),
  };
  const config = {
    getOrThrow: (key: string) => {
      if (key === 'SSO_JWT_SECRET') return SECRET;
      throw new Error(`Missing config ${key}`);
    },
    get: () => undefined,
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController, PowerBIController],
      providers: [
        AuthService,
        AuthGuard,
        RolesGuard,
        { provide: ConfigService, useValue: config },
        { provide: PowerBIService, useValue: powerBI },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());

  async function createSession(role: UserRole): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/auth/session')
      .send({ token: signToken(role) })
      .expect(200);
    const setCookie = response.headers['set-cookie'];
    const cookie = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    if (!cookie) throw new Error('No se emitió la cookie de sesión.');
    return cookie.split(';')[0];
  }

  it('requiere una sesión válida', async () => {
    await request(app.getHttpServer())
      .get('/powerbi/postventa/embed-config')
      .expect(401);
    expect(powerBI.getEmbedConfig).not.toHaveBeenCalled();
  });

  it.each([UserRole.Administrator, UserRole.Coordinator])(
    'entrega configuración a %s',
    async role => {
      const cookie = await createSession(role);
      const response = await request(app.getHttpServer())
        .get('/powerbi/postventa/embed-config')
        .set('Cookie', cookie)
        .expect(200);
      expect(response.body).toEqual(expect.objectContaining({
        id: 'report-id',
        tokenType: 'Embed',
      }));
      expect(powerBI.getEmbedConfig).toHaveBeenCalledTimes(1);
    },
  );

  it('impide al Operador solicitar un embed token', async () => {
    const cookie = await createSession(UserRole.Operator);
    await request(app.getHttpServer())
      .get('/powerbi/postventa/embed-config')
      .set('Cookie', cookie)
      .expect(403);
    expect(powerBI.getEmbedConfig).not.toHaveBeenCalled();
  });
});
