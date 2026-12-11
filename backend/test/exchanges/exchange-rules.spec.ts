import {
  assertReplacementAvailable,
} from '../../src/exchanges/exchange-rules';
import {
  ProductAvailability,
} from '../../src/exchanges/inventory-stock.gateway';
describe('HU-08 / HU-09: reglas de cambio', () => {
  const warehouse = {
    warehouseId: 1,
    warehouseName: 'Bodega Central',
    warehouseAddress: 'Santiago',
    availableQuantity: 10,
    reservedQuantity: 2,
  };
  const product: ProductAvailability = {
    productId: 1,
    productName: 'Downtown',
    sku: '60380-1',
    active: true,
    warehouses: [warehouse],
  };
  it('permite solicitar un cambio con stock suficiente', () => {
    expect(() =>
      assertReplacementAvailable(product, 3),
    ).not.toThrow();
  });
  it('permite solicitar la cantidad disponible conservadora', () => {
    expect(() =>
      assertReplacementAvailable(product, 8),
    ).not.toThrow();
  });
  it('rechaza una cantidad superior al stock', () => {
    expect(() =>
      assertReplacementAvailable(product, 11),
    ).toThrow(
      'No existe stock suficiente',
    );
  });
  it('no vuelve a descontar reservas del disponible', () => {
    expect(() =>
      assertReplacementAvailable(product, 9),
    ).not.toThrow();
  });
  it('rechaza un producto inactivo', () => {
    expect(() =>
      assertReplacementAvailable(
        {
          ...product,
          active: false,
        },
        1,
      ),
    ).toThrow(
      'El producto de reemplazo está inactivo',
    );
  });
  it('rechaza un producto sin bodegas', () => {
    expect(() =>
      assertReplacementAvailable(
        {
          ...product,
          warehouses: [],
        },
        1,
      ),
    ).toThrow(
      'No existe stock suficiente',
    );
  });
  it('no suma stock de distintas bodegas', () => {
    expect(() =>
      assertReplacementAvailable(
        {
          ...product,
          warehouses: [
            {
              ...warehouse,
              availableQuantity: 3,
              reservedQuantity: 0,
            },
            {
              ...warehouse,
              warehouseId: 2,
              availableQuantity: 4,
              reservedQuantity: 0,
            },
          ],
        },
        5,
      ),
    ).toThrow(
      'No existe stock suficiente',
    );
  });
  it.each([0, -1, 1.5, 2147483648])(
    'rechaza una cantidad inválida: %s',
    quantity => {
      expect(() =>
        assertReplacementAvailable(
          product,
          quantity,
        ),
      ).toThrow(
        'La cantidad del cambio no es válida',
      );
    },
  );
});
