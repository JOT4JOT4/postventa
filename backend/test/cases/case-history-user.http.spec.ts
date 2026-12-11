import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AuthGuard } from '../../src/auth/auth.guard';
import { RolesGuard } from '../../src/auth/roles.guard';
import { CasesController } from '../../src/cases/cases.controller';
import { CasesService } from '../../src/cases/cases.service';
import { RequestsController } from '../../src/requests/requests.controller';
import { RequestsService } from '../../src/requests/requests.service';
import { authenticatedTestProviders, installAuthenticatedTestSession } from '../auth/authenticated-test-session';
import { validInput } from '../requests/fixtures';

const sessionUser = {
  id: '1',
  employeeId: 1,
  username: 'admin',
  name: 'Jefatura de prueba',
  roles: ['JEFE_POSTVENTA'],
  role: 'JEFE_POSTVENTA',
};

describe('HU-15: el usuario del historial proviene de la sesión', () => {
  let app: INestApplication;
  const cases = { updateStatus: jest.fn(), getHistory: jest.fn() };
  const requests = { create: jest.fn(), purchaseContext: jest.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [CasesController, RequestsController],
      providers: [
        { provide: CasesService, useValue: cases },
        { provide: RequestsService, useValue: requests },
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
    cases.updateStatus.mockResolvedValue({ id: 1, status: 'En revisión' });
    requests.create.mockResolvedValue({ id: 1, status: 'Abierto' });
  });
  afterAll(async () => app.close());

  it('entrega el usuario autenticado al cambiar el estado', async () => {
    await request(app.getHttpServer()).patch('/postventa/solicitudes/1/estado')
      .send({ status: 'En revisión' }).expect(200);
    expect(cases.updateStatus).toHaveBeenCalledWith(1, { status: 'En revisión' }, sessionUser);
  });

  it('entrega el usuario autenticado al registrar la solicitud', async () => {
    await request(app.getHttpServer()).post('/postventa/solicitudes').send(validInput).expect(201);
    expect(requests.create).toHaveBeenCalledWith(validInput, sessionUser);
  });

  it.each(['userId', 'userName', 'user', 'usuario_id', 'usuario_nombre'])(
    'rechaza el campo %s en el cuerpo del cambio de estado', async field => {
      await request(app.getHttpServer()).patch('/postventa/solicitudes/1/estado')
        .send({ status: 'En revisión', [field]: 'suplantado' }).expect(400);
      expect(cases.updateStatus).not.toHaveBeenCalled();
    },
  );

  it.each(['userId', 'userName', 'usuario_nombre'])(
    'rechaza el campo %s en el cuerpo del registro', async field => {
      await request(app.getHttpServer()).post('/postventa/solicitudes')
        .send({ ...validInput, [field]: 'suplantado' }).expect(400);
      expect(requests.create).not.toHaveBeenCalled();
    },
  );

  it('devuelve el usuario de cada evento en el historial', async () => {
    const history = [
      { previousStatus: null, newStatus: 'Abierto', note: null, changedAt: '2026-10-25T10:00:00.000Z',
        userId: null, userName: null },
      { previousStatus: 'Abierto', newStatus: 'En revisión', note: null, changedAt: '2026-10-26T10:00:00.000Z',
        userId: '1', userName: 'Jefatura de prueba' },
    ];
    cases.getHistory.mockResolvedValue(history);
    const res = await request(app.getHttpServer()).get('/postventa/solicitudes/1/historial').expect(200);
    expect(res.body).toEqual(history);
  });
});
