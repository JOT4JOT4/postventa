import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createHmac } from 'node:crypto';
import * as request from 'supertest';
import { AuthGuard } from '../../src/auth/auth.guard';
import { AuthService } from '../../src/auth/auth.service';
import { UserRole } from '../../src/auth/auth.types';
import { RolesGuard } from '../../src/auth/roles.guard';
import { PowerBIController } from '../../src/powerbi/powerbi.controller';
import { PowerBIService } from '../../src/powerbi/powerbi.service';

const SECRET = 'powerbi-test-secret-at-least-thirty-two-bytes';
const rolesByEmployee: Record<number, UserRole> = {
  1: UserRole.ModuleAdministrator,
  2: UserRole.Analyst,
  3: UserRole.Assistant,
};

function signToken(employeeId: number): string {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    sub: employeeId,
    employeeId,
    username: `empleado${employeeId}`,
    source: 'db',
    iat: now,
    exp: now + 8 * 60 * 60,
  })).toString('base64url');
  const signature = createHmac('sha256', SECRET).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

describe('Power BI postventa endpoints con SSO RRHH', () => {
  let app: INestApplication;
  const powerBiService = {
    getEmbedConfig: jest.fn().mockResolvedValue({
      reportId: 'report-id',
      embedUrl: 'https://app.powerbi.com/reportEmbed',
      accessToken: 'embed-token',
      expiration: '2025-01-01T00:00:00.000Z',
    }),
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
      controllers: [PowerBIController],
      providers: [
        AuthService,
        AuthGuard,
        RolesGuard,
        { provide: ConfigService, useValue: config },
        { provide: PowerBIService, useValue: powerBiService },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    directoryFetch = jest.spyOn(global, 'fetch').mockImplementation(async () => new Response(
      JSON.stringify(Object.entries(rolesByEmployee).map(([employeeId, role]) => ({
        employeeId: Number(employeeId),
        name: `Empleado ${employeeId}`,
        roles: [role],
      }))),
      { status: 200 },
    ));
  });
  afterEach(() => directoryFetch.mockRestore());
  afterAll(async () => app.close());

  it.each([1, 2, 3])('permite a empleado vigente consultar su configuración (%s)', async (employeeId) => {
    const response = await request(app.getHttpServer())
      .get('/powerbi/postventa/embed-config')
      .set('Authorization', `Bearer ${signToken(employeeId)}`)
      .expect(200);
    expect(response.body).toMatchObject({
      reportId: 'report-id',
      embedUrl: 'https://app.powerbi.com/reportEmbed',
      accessToken: 'embed-token',
    });
    expect(powerBiService.getEmbedConfig).toHaveBeenCalledTimes(1);
  });

  it('rechaza el acceso anónimo', async () => {
    await request(app.getHttpServer()).get('/powerbi/postventa/embed-config').expect(401);
    expect(powerBiService.getEmbedConfig).not.toHaveBeenCalled();
  });
});
