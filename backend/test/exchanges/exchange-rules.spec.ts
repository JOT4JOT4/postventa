import {
  assertReplacementAvailable,
  assertExchangeAllowed,
} from '../../src/exchanges/exchange-rules';

import {
  ProductAvailability,
} from '../../src/exchanges/inventory-stock.gateway';

import {
  ExchangeCaseContext,
} from '../../src/exchanges/exchange.types';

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

  it('bloquea disponibilidad incierta por reservas', () => {

    expect(() =>
      assertReplacementAvailable(product, 9),
    ).toThrow(
      'No se puede garantizar la disponibilidad',
    );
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

describe('HU-08: validación del caso de cambio', () => {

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

  it('permite un cambio para un caso válido', () => {
    expect(() =>
      assertExchangeAllowed(context, false),
    ).not.toThrow();
  });

  it('rechaza un caso inexistente', () => {
    expect(() =>
      assertExchangeAllowed(null, false),
    ).toThrow('El caso indicado no existe.');
  });

  it.each([
    'Reclamo',
    'Devolución',
    'Reembolso',
  ])('rechaza un caso de tipo %s', caseType => {
    expect(() =>
      assertExchangeAllowed(
        { ...context, caseType },
        false,
      ),
    ).toThrow('Solo los casos de tipo Cambio');
  });

  it.each([
    'Abierto',
    'En revisión',
    'Rechazado',
    'Cerrado',
  ])('rechaza un caso en estado %s', caseStatus => {
    expect(() =>
      assertExchangeAllowed(
        { ...context, caseStatus },
        false,
      ),
    ).toThrow('Solo se puede registrar un cambio para un caso aprobado');
  });

  it('impide registrar cambios duplicados', () => {
    expect(() =>
      assertExchangeAllowed(context, true),
    ).toThrow('El caso ya tiene un cambio registrado.');
  });

  it('rechaza un cambio sin devolución', () => {
    expect(() =>
      assertExchangeAllowed(
        { ...context, returnId: null },
        false,
      ),
    ).toThrow('Debes registrar primero la devolución');
  });

  it('rechaza una devolución ajena a los productos del caso', () => {
    expect(() =>
      assertExchangeAllowed(
        {
          ...context,
          returnBelongsToCase: false,
        },
        false,
      ),
    ).toThrow('La devolución no corresponde');
  });

  it.each([null, 0, -1, 1.5])(
    'rechaza una cantidad inválida: %s',
    quantity => {
      expect(() =>
        assertExchangeAllowed(
          { ...context, quantity },
          false,
        ),
      ).toThrow('La cantidad registrada en la devolución no es válida');
    },
  );
});

