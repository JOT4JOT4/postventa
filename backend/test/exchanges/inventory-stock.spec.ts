
import { DataSource } from 'typeorm';
import {
  DatabaseInventoryStockGateway,
} from '../../src/exchanges/inventory-stock.gateway';

describe('HU-09: disponibilidad de Inventario', () => {

  const query = jest.fn();

  const db = {
    manager: { query },
  } as unknown as DataSource;

  let gateway: DatabaseInventoryStockGateway;

  const product = {
    productId: 120,
    productName: 'LEGO Technic',
    sku: 'LEGO-120',
    active: true,
  };

  const warehouse = {
    warehouseId: 1,
    warehouseName: 'Bodega Central',
    warehouseAddress: 'Calama',
    availableQuantity: 15,
    reservedQuantity: 3,
  };

  beforeEach(() => {
    query.mockReset();

    gateway = new DatabaseInventoryStockGateway(db);
  });

  it('consulta un producto y su disponibilidad', async () => {

    query.mockResolvedValue([
      { ...product, ...warehouse },
    ]);

    const result = await gateway.findAvailability(120);

    expect(result).toEqual({
      ...product,
      warehouses: [warehouse],
    });

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE p.id_producto = $1'),
      [120],
    );
  });

  it('devuelve null si el producto no existe', async () => {

    query.mockResolvedValue([]);

    const result = await gateway.findAvailability(999);

    expect(result).toBeNull();
  });

  it('identifica un producto sin registros de stock', async () => {

    query.mockResolvedValue([
      {
        ...product,
        warehouseId: null,
        warehouseName: null,
        warehouseAddress: null,
        availableQuantity: null,
        reservedQuantity: null,
      },
    ]);

    const result = await gateway.findAvailability(120);

    expect(result?.warehouses).toEqual([]);
  });

  it('identifica una bodega sin unidades disponibles', async () => {

    query.mockResolvedValue([
      {
        ...product,
        ...warehouse,
        availableQuantity: 0,
      },
    ]);

    const result = await gateway.findAvailability(120);

    expect(
      result?.warehouses[0].availableQuantity,
    ).toBe(0);
  });

  it('consulta stock en diferentes bodegas', async () => {

    query.mockResolvedValue([
      { ...product, ...warehouse },
      {
        ...product,
        ...warehouse,
        warehouseId: 2,
        warehouseName: 'Bodega Secundaria',
        availableQuantity: 5,
        reservedQuantity: 0,
      },
    ]);

    const result = await gateway.findAvailability(120);

    expect(result?.warehouses).toHaveLength(2);

    expect(
      result?.warehouses[1].availableQuantity,
    ).toBe(5);
  });

  it('identifica productos inactivos', async () => {

    query.mockResolvedValue([
      {
        ...product,
        ...warehouse,
        active: false,
      },
    ]);

    const result = await gateway.findAvailability(120);

    expect(result?.active).toBe(false);
  });

  it('propaga un error de Inventario', async () => {

    query.mockRejectedValue(
      new Error('Inventario no disponible'),
    );

    await expect(
      gateway.findAvailability(120),
    ).rejects.toThrow('Inventario no disponible');
  });
});
