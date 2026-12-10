import { AuthModule } from '../../src/auth/auth.module';
import { AuthService } from '../../src/auth/auth.service';

import {
  authenticatedTestProviders,
  installAuthenticatedTestSession,
} from '../auth/authenticated-test-session';

import {
  ConflictException,
  INestApplication,
  NotFoundException,
} from '@nestjs/common';

import { Test } from '@nestjs/testing';
import * as request from 'supertest';

import {
  ExchangesModule,
} from '../../src/exchanges/exchanges.module';

import {
  InventoryStockGateway,
} from '../../src/exchanges/inventory-stock.gateway';

import {
  ExchangeRegistrationService,
} from '../../src/exchanges/exchange-registration.service';

describe('HU-08: contrato HTTP de cambios', () => {

  let app: INestApplication;

  const registration = {
    create: jest.fn(),
    findByCase: jest.fn(),
  };

  const input = {
    replacementProductId: 1,
    justification: 'Producto defectuoso',
  };

  const exchange = {
    id: 8,
    caseId: 15,
    replacementProductId: 1,
    justification: 'Producto defectuoso',
    returnId: 30,
    originalProductId: 1,
    quantity: 2,
    status: 'Pendiente de despacho',
  };


  beforeAll(async () => {

    const module = await Test.createTestingModule({
      imports: [AuthModule, ExchangesModule],
    })
      .overrideProvider(AuthService)
      .useValue(authenticatedTestProviders[0].useValue)
      .overrideProvider(InventoryStockGateway)
      .useValue({
        findAvailability: jest.fn(),
      })
      .overrideProvider(ExchangeRegistrationService)
      .useValue(registration)
      .compile();

    app = module.createNestApplication();

    installAuthenticatedTestSession(app);

    await app.init();
  });


  beforeEach(() => {

    registration.create.mockReset();
    registration.findByCase.mockReset();

    registration.create.mockResolvedValue(
      exchange,
    );

    registration.findByCase.mockResolvedValue([
      {
        ...exchange,
        caseStatus: 'Aprobado',
        status: 'Despacho sin verificar',
      },
    ]);
  });

  afterAll(async () => {
    await app.close();
  });

  it('registra un cambio mediante POST', async () => {

    const response = await request(
      app.getHttpServer(),
    )
      .post('/postventa/casos/15/cambios')
      .send(input)
      .expect(201);

    expect(response.body).toEqual(exchange);

    expect(registration.create)
      .toHaveBeenCalledWith(
        15,
        expect.objectContaining(input),
      );
  });

  it.each([
    { replacementProductId: 0 },
    { replacementProductId: '1' },
    { justification: '   ' },
    { quantity: 999 },
  ])('rechaza datos inválidos: %j', async invalid => {

    await request(app.getHttpServer())
      .post('/postventa/casos/15/cambios')
      .send({
        ...input,
        ...invalid,
      })
      .expect(400);

    expect(registration.create)
      .not.toHaveBeenCalled();
  });

  it('consulta los cambios mediante GET', async () => {

    const response = await request(
      app.getHttpServer(),
    )
      .get('/postventa/casos/15/cambios')
      .expect(200);

    expect(response.body).toHaveLength(1);

    expect(response.body[0].id).toBe(8);

    expect(registration.findByCase)
      .toHaveBeenCalledWith(15);
  });

  it('informa cuando el caso no existe', async () => {

    registration.findByCase.mockRejectedValue(
      new NotFoundException(
        'El caso indicado no existe.',
      ),
    );

    await request(app.getHttpServer())
      .get('/postventa/casos/999/cambios')
      .expect(404);
  });

  it('rechaza un ID inválido al registrar', async () => {

    await request(app.getHttpServer())
      .post('/postventa/casos/0/cambios')
      .send(input)
      .expect(400);

    expect(registration.create)
      .not.toHaveBeenCalled();
  });

  it('rechaza un ID inválido al consultar', async () => {

    await request(app.getHttpServer())
      .get('/postventa/casos/abc/cambios')
      .expect(400);

    expect(registration.findByCase)
      .not.toHaveBeenCalled();
  });

  it('impide confirmar un cambio sin stock', async () => {

    registration.create.mockRejectedValue(
      new ConflictException(
        'No existe stock suficiente para realizar el cambio.',
      ),
    );

    const response = await request(
      app.getHttpServer(),
    )
      .post('/postventa/casos/15/cambios')
      .send(input)
      .expect(409);

    expect(response.body.message)
      .toContain('No existe stock suficiente');
  });
});
