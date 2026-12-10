
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';

import { AuthModule } from '../../src/auth/auth.module';
import { AuthService } from '../../src/auth/auth.service';

import {
  authenticatedTestProviders,
  installAuthenticatedTestSession,
} from '../auth/authenticated-test-session';

import { ExchangesModule } from '../../src/exchanges/exchanges.module';
import {
  ExchangeRegistrationService,
} from '../../src/exchanges/exchange-registration.service';

import {
  InventoryStockGateway,
} from '../../src/exchanges/inventory-stock.gateway';

describe('HU-09: contrato HTTP de disponibilidad', () => {
  let app: INestApplication;

  const gateway = {
    findAvailability: jest.fn(),
  };

  const product = {
    productId: 120,
    productName: 'LEGO Technic',
    sku: 'LEGO-120',
    active: true,
    warehouses: [
      {
        warehouseId: 1,
        warehouseName: 'Bodega Central',
        warehouseAddress: 'Calama',
        availableQuantity: 15,
        reservedQuantity: 3,
      },
    ],
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AuthModule, ExchangesModule],
    })
      .overrideProvider(AuthService)
      .useValue(authenticatedTestProviders[0].useValue)
      .overrideProvider(InventoryStockGateway)
      .useValue(gateway)
      .overrideProvider(ExchangeRegistrationService)
      .useValue({
        create: jest.fn(),
        findByCase: jest.fn(),
      })
      .compile();

app = module.createNestApplication();

installAuthenticatedTestSession(app);

await app.init();
  });

  beforeEach(() => {
    gateway.findAvailability.mockReset();
    gateway.findAvailability.mockResolvedValue(product);
  });

  afterAll(async () => {
    await app.close();
  });

  it('consulta disponibilidad mediante el identificador', async () => {
    const response = await request(app.getHttpServer())
      .get('/postventa/productos/120/disponibilidad')
      .expect(200);

    expect(response.body).toEqual(product);

    expect(gateway.findAvailability)
      .toHaveBeenCalledWith(120);
  });

  it('informa cuando el producto no existe', async () => {
    gateway.findAvailability.mockResolvedValue(null);

    const response = await request(app.getHttpServer())
      .get('/postventa/productos/999/disponibilidad')
      .expect(404);

    expect(response.body.message)
      .toContain('El producto indicado no existe.');
  });

  it('informa cuando el producto no tiene stock', async () => {
    gateway.findAvailability.mockResolvedValue({
      ...product,
      warehouses: [
        {
          ...product.warehouses[0],
          availableQuantity: 0,
        },
      ],
    });

    const response = await request(app.getHttpServer())
      .get('/postventa/productos/120/disponibilidad')
      .expect(200);

    expect(
      response.body.warehouses[0].availableQuantity,
    ).toBe(0);
  });

  it('informa cuando un producto no tiene bodegas', async () => {
    gateway.findAvailability.mockResolvedValue({
      ...product,
      warehouses: [],
    });

    const response = await request(app.getHttpServer())
      .get('/postventa/productos/120/disponibilidad')
      .expect(200);

    expect(response.body.warehouses).toEqual([]);
  });

  it('informa cuando el producto está inactivo', async () => {
    gateway.findAvailability.mockResolvedValue({
      ...product,
      active: false,
    });

    const response = await request(app.getHttpServer())
      .get('/postventa/productos/120/disponibilidad')
      .expect(200);

    expect(response.body.active).toBe(false);
  });

  it.each([
    '0',
    '-1',
    'abc',
    '2147483648',
  ])('rechaza el identificador inválido %s', async (id) => {
    await request(app.getHttpServer())
      .get(`/postventa/productos/${id}/disponibilidad`)
      .expect(400);

    expect(gateway.findAvailability)
      .not.toHaveBeenCalled();
  });

  it('controla los errores de Inventario', async () => {
    gateway.findAvailability.mockRejectedValue(
      new Error('Error interno de PostgreSQL'),
    );

    const response = await request(app.getHttpServer())
      .get('/postventa/productos/120/disponibilidad')
      .expect(503);

    expect(response.body.message).toContain(
      'No fue posible consultar la disponibilidad en Inventario.',
    );

    expect(JSON.stringify(response.body))
      .not.toContain('Error interno de PostgreSQL');
  });
});
