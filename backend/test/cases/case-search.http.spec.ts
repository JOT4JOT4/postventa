import { INestApplication, Provider, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AuthGuard } from '../../src/auth/auth.guard';
import { AuthService } from '../../src/auth/auth.service';
import { UserRole } from '../../src/auth/auth.types';
import { RolesGuard } from '../../src/auth/roles.guard';
import { CasesController } from '../../src/cases/cases.controller';
import { CasesService } from '../../src/cases/cases.service';
import { authenticatedTestProviders, installAuthenticatedTestSession } from '../auth/authenticated-test-session';

const service = { findAll: jest.fn() };

const assistantSession: Provider = {
  provide: AuthService,
  useValue: {
    authenticateToken: () => ({
      id: '3',
      employeeId: 3,
      username: 'asistente',
      name: 'Asistente de prueba',
      roles: [UserRole.Assistant],
      role: UserRole.Assistant,
    }),
  },
};

async function createApp(sessionProviders: Provider[]): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers: [CasesController],
    providers: [{ provide: CasesService, useValue: service }, AuthGuard, RolesGuard, ...sessionProviders],
  }).compile();
  const app = module.createNestApplication();
  installAuthenticatedTestSession(app);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init();
  return app;
}

describe('HU-13: búsqueda y filtros en GET /postventa/solicitudes', () => {
  let app: INestApplication;

  beforeAll(async () => { app = await createApp(authenticatedTestProviders); });
  beforeEach(() => {
    jest.clearAllMocks();
    service.findAll.mockResolvedValue([]);
  });
  afterAll(async () => app.close());

  it('sin parámetros consulta el listado completo como en HU-12', async () => {
    await request(app.getHttpServer()).get('/postventa/solicitudes').expect(200);
    expect(service.findAll).toHaveBeenCalledWith({});
  });

  it.each([
    [{ id: '101' }, { id: 101 }],
    [{ type: 'Cambio' }, { type: 'Cambio' }],
    [{ status: 'En revisión' }, { status: 'En revisión' }],
    [{ id: ' 7 ', type: 'Devolución', status: 'Abierto' }, { id: 7, type: 'Devolución', status: 'Abierto' }],
  ])('convierte los criterios %j y los entrega al servicio', async (query, expected) => {
    await request(app.getHttpServer()).get('/postventa/solicitudes').query(query).expect(200);
    expect(service.findAll).toHaveBeenCalledWith(expected);
  });

  it.each([
    ['id=0', 'identificador'],
    ['id=abc', 'identificador'],
    ['id=1.5', 'identificador'],
    ['id=2147483648', 'identificador'],
    ['id=', 'no puede estar vacío'],
    ['type=Garant%C3%ADa', 'tipo indicado no es válido'],
    ['type=reclamo', 'tipo indicado no es válido'],
    ['status=Pendiente', 'estado indicado no es válido'],
    ['status=%20%20', 'no puede estar vacío'],
    ['status=Abierto&status=Cerrado', 'una sola vez'],
    ['estado=Abierto', 'Parámetro de búsqueda no permitido'],
    ['status[x]=Abierto', 'Parámetro de búsqueda no permitido'],
  ])('rechaza ?%s con 400 en español sin consultar la BD', async (query, message) => {
    const res = await request(app.getHttpServer()).get(`/postventa/solicitudes?${query}`).expect(400);
    expect(res.body.message).toContain(message);
    expect(service.findAll).not.toHaveBeenCalled();
  });
});

describe('HU-13: permisos del listado filtrado', () => {
  let app: INestApplication;

  beforeAll(async () => { app = await createApp([assistantSession]); });
  afterAll(async () => app.close());

  it('Asistente mantiene acceso de lectura al listado con filtros', async () => {
    service.findAll.mockResolvedValue([]);
    await request(app.getHttpServer()).get('/postventa/solicitudes')
      .query({ type: 'Reclamo', status: 'Abierto' }).expect(200);
    expect(service.findAll).toHaveBeenLastCalledWith({ type: 'Reclamo', status: 'Abierto' });
  });
});
