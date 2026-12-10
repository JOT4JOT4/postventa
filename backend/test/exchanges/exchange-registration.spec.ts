
import {
  DataSource,
  EntityManager,
} from 'typeorm';

import {
  ExchangeRegistrationService,
} from '../../src/exchanges/exchange-registration.service';

import {
  InventoryStockGateway,
} from '../../src/exchanges/inventory-stock.gateway';

import {
  ExchangeCaseContext,
} from '../../src/exchanges/exchange.types';

describe('HU-08: registro transaccional de cambios', () => {

  const query = jest.fn();

  const manager = {
    query,
  } as unknown as EntityManager;

  const transaction = jest.fn();

  const db = {
    transaction,
  } as unknown as DataSource;

  const inventory = {
    findAvailability: jest.fn(),
  };

  const service = new ExchangeRegistrationService(
    db,
    inventory as InventoryStockGateway,
  );

  const context: ExchangeCaseContext = {
    caseId: 15,
    caseType: 'Cambio',
    caseStatus: 'Aprobado',
    purchaseId: 25,
    returnId: 30,
    purchaseItemId: 40,
    originalProductId: 1,
    quantity: 2,
    returnBelongsToCase: true,
  };

  const product = {
    productId: 1,
    productName: 'Downtown',
    sku: '60380-1',
    active: true,
    warehouses: [
      {
        warehouseId: 2,
        warehouseName: 'Bodega Coquimbo',
        warehouseAddress: 'Coquimbo',
        availableQuantity: 14,
        reservedQuantity: 0,
      },
    ],
  };

  const input = {
    replacementProductId: 1,
    justification: 'Producto defectuoso',
  };

  const storedExchange = {
    id: 8,
    caseId: 15,
    replacementProductId: 1,
    justification: 'Producto defectuoso',
  };

  function prepareValidQueries() {
    query
      .mockResolvedValueOnce([
        { id_reclamo: 15 },
      ])
      .mockResolvedValueOnce([context])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          quantity: '2',
          positiveDetails: true,
        },
      ]);
  }

  function expectNoInsert() {
    const insertCalls = query.mock.calls.filter(
      ([sql]) =>
        String(sql).includes('INSERT INTO'),
    );

    expect(insertCalls).toHaveLength(0);
  }

  beforeEach(() => {

    query.mockReset();
    transaction.mockReset();

    inventory.findAvailability.mockReset();
    inventory.findAvailability.mockResolvedValue(
      product,
    );

    transaction.mockImplementation(
      async (
        _isolation: string,
        action: (
          manager: EntityManager,
        ) => Promise<unknown>,
      ) => action(manager),
    );
  });

  it('registra un cambio válido', async () => {

    prepareValidQueries();

    query.mockResolvedValueOnce([
      storedExchange,
    ]);

    const result = await service.create(
      15,
      input,
    );

    expect(result).toEqual({
      ...storedExchange,
      returnId: 30,
      originalProductId: 1,
      quantity: 2,
      status: 'Pendiente de despacho',
    });

    expect(transaction).toHaveBeenCalledWith(
      'READ COMMITTED',
      expect.any(Function),
    );

    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('FOR UPDATE'),
      [15],
    );

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining(
        'INSERT INTO postventa.cambio_producto',
      ),
      [15, 1, 'Producto defectuoso'],
    );

    expect(
      inventory.findAvailability,
    ).toHaveBeenCalledWith(1, manager);
  });

  it('rechaza un caso inexistente', async () => {

    query.mockResolvedValueOnce([]);

    await expect(
      service.create(999, input),
    ).rejects.toThrow(
      'El caso indicado no existe.',
    );

    expectNoInsert();
  });

  it('rechaza un caso no aprobado', async () => {

    query
      .mockResolvedValueOnce([
        { id_reclamo: 15 },
      ])
      .mockResolvedValueOnce([
        {
          ...context,
          caseStatus: 'Abierto',
        },
      ])
      .mockResolvedValueOnce([]);

    await expect(
      service.create(15, input),
    ).rejects.toThrow(
      'Solo se puede registrar un cambio para un caso aprobado',
    );

    expectNoInsert();
  });

  it('impide registrar un cambio duplicado', async () => {

    query
      .mockResolvedValueOnce([
        { id_reclamo: 15 },
      ])
      .mockResolvedValueOnce([context])
      .mockResolvedValueOnce([
        storedExchange,
      ]);

    await expect(
      service.create(15, input),
    ).rejects.toThrow(
      'El caso ya tiene un cambio registrado.',
    );

    expectNoInsert();
  });

  it('rechaza una devolución aún no recibida', async () => {

    query
      .mockResolvedValueOnce([
        { id_reclamo: 15 },
      ])
      .mockResolvedValueOnce([context])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          quantity: '0',
          positiveDetails: false,
        },
      ]);

    await expect(
      service.create(15, input),
    ).rejects.toThrow(
      'Inventario aún no confirma la recepción completa',
    );

    expectNoInsert();
  });

  it('rechaza una recepción parcial', async () => {

    query
      .mockResolvedValueOnce([
        { id_reclamo: 15 },
      ])
      .mockResolvedValueOnce([context])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          quantity: '1',
          positiveDetails: true,
        },
      ]);

    await expect(
      service.create(15, input),
    ).rejects.toThrow(
      'Inventario aún no confirma la recepción completa',
    );

    expectNoInsert();
  });

  it('rechaza un reemplazo inexistente', async () => {

    prepareValidQueries();

    inventory.findAvailability.mockResolvedValue(
      null,
    );

    await expect(
      service.create(15, input),
    ).rejects.toThrow(
      'El producto de reemplazo no existe.',
    );

    expectNoInsert();
  });

  it('impide registrar un cambio sin stock', async () => {

    prepareValidQueries();

    inventory.findAvailability.mockResolvedValue({
      ...product,
      warehouses: [
        {
          ...product.warehouses[0],
          availableQuantity: 0,
        },
      ],
    });

    await expect(
      service.create(15, input),
    ).rejects.toThrow(
      'No existe stock suficiente',
    );

    expectNoInsert();
  });

  it('rechaza un reemplazo inactivo', async () => {

    prepareValidQueries();

    inventory.findAvailability.mockResolvedValue({
      ...product,
      active: false,
    });

    await expect(
      service.create(15, input),
    ).rejects.toThrow(
      'El producto de reemplazo está inactivo',
    );

    expectNoInsert();
  });

  it('controla los errores de persistencia', async () => {

    prepareValidQueries();

    query.mockRejectedValueOnce(
      new Error('Error interno de PostgreSQL'),
    );

    await expect(
      service.create(15, input),
    ).rejects.toThrow(
      'No fue posible registrar el cambio de producto',
    );
  });

  
  it('consulta un cambio previamente registrado', async () => {

    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([context])
      .mockResolvedValueOnce([storedExchange])
      .mockResolvedValueOnce([]);

    const result = await service.findByCase(15);

    expect(result).toEqual([
      {
        ...storedExchange,
        returnId: 30,
        originalProductId: 1,
        quantity: 2,
        caseStatus: 'Aprobado',
        status: 'Despacho sin verificar',
        dispatchEvidence: {
          status: 'Sin evidencia',
          expectedQuantity: 2,
          dispatchedQuantity: 0,
          movementIds: [],
          observation:
            'No se encontraron egresos asociados al reemplazo.',
        },
      },
    ]);

    expect(query).toHaveBeenNthCalledWith(
      1,
      'SET TRANSACTION READ ONLY',
    );

    expect(query).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining(
        "m.tipo_operacion = 'EGRESO'",
      ),
      [30, 25],
    );

    expectNoInsert();
  });


  it('devuelve un arreglo vacío si no hay cambios', async () => {

    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([context])
      .mockResolvedValueOnce([]);

    const result = await service.findByCase(15);

    expect(result).toEqual([]);

    expectNoInsert();
  });

  it('rechaza la consulta de un caso inexistente', async () => {

    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    await expect(
      service.findByCase(999),
    ).rejects.toThrow(
      'El caso indicado no existe.',
    );

    expectNoInsert();
  });

  
  it('permite consultar cambios de un caso cerrado', async () => {

    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          ...context,
          caseStatus: 'Cerrado',
        },
      ])
      .mockResolvedValueOnce([storedExchange])
      .mockResolvedValueOnce([]);

    const result = await service.findByCase(15);

    expect(result[0].caseStatus).toBe(
      'Cerrado',
    );

    expect(
      result[0].dispatchEvidence.status,
    ).toBe('Sin evidencia');

    expectNoInsert();
  });


  const dispatchMovement = {
    movementId: 200,
    detailId: 500,
    returnId: 30,
    orderId: 25,
    employeeId: 10,
    productId: 1,
    warehouseId: 2,
    quantity: 2,
    registeredAt: new Date(
      '2026-12-10T03:00:00Z',
    ),
  };

  it('recupera evidencia compatible de despacho', async () => {

    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([context])
      .mockResolvedValueOnce([storedExchange])
      .mockResolvedValueOnce([dispatchMovement]);

    const result = await service.findByCase(15);

    expect(
      result[0].dispatchEvidence.status,
    ).toBe('Evidencia compatible');

    expect(
      result[0].dispatchEvidence.dispatchedQuantity,
    ).toBe(2);

    expect(
      result[0].dispatchEvidence.movementIds,
    ).toEqual([200]);

    expect(result[0].status).toBe(
      'Despacho sin verificar',
    );

    expectNoInsert();
  });

  it('informa un despacho parcial', async () => {

    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([context])
      .mockResolvedValueOnce([storedExchange])
      .mockResolvedValueOnce([
        {
          ...dispatchMovement,
          quantity: 1,
        },
      ]);

    const result = await service.findByCase(15);

    expect(
      result[0].dispatchEvidence.status,
    ).toBe('Despacho parcial');

    expect(
      result[0].dispatchEvidence.dispatchedQuantity,
    ).toBe(1);

    expectNoInsert();
  });

  it('detecta un egreso de un producto incorrecto', async () => {

    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([context])
      .mockResolvedValueOnce([storedExchange])
      .mockResolvedValueOnce([
        {
          ...dispatchMovement,
          productId: 99,
        },
      ]);

    const result = await service.findByCase(15);

    expect(
      result[0].dispatchEvidence.status,
    ).toBe('Inconsistencia de despacho');

    expect(
      result[0].dispatchEvidence.dispatchedQuantity,
    ).toBeNull();

    expectNoInsert();
  });

  it('rechaza la consulta de cambios duplicados', async () => {

    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([context])
      .mockResolvedValueOnce([
        storedExchange,
        {
          ...storedExchange,
          id: 9,
        },
      ]);

    await expect(
      service.findByCase(15),
    ).rejects.toThrow(
      'El caso tiene varios cambios registrados',
    );

    expect(query).toHaveBeenCalledTimes(3);

    expectNoInsert();
  });

});
