
import { act, renderHook } from '@testing-library/react';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  useExchange,
} from '../src/exchanges/use-exchange';

import {
  listExchanges,
  createExchange,
} from '../src/exchanges/exchange-api';

import {
  getReturns,
} from '../src/returns/return-api';

vi.mock('../src/exchanges/exchange-api', () => ({
  listExchanges: vi.fn(),
  createExchange: vi.fn(),
}));

vi.mock('../src/returns/return-api', () => ({
  getReturns: vi.fn(),
}));

describe('HU-08: gestión de cambios', () => {

  const originalReturn = {
    id: 30,
    caseId: 15,
    purchaseId: 25,
    customerId: 10,
    purchaseItemId: 40,
    productId: 1,
    productName: 'Downtown',
    quantity: 2,
    returnDate: '2026-12-09',
    reason: 'Producto defectuoso',
  };

  const reception = {
    status: 'Recibida apta' as const,
    warehouseId: 2,
    warehouseName: 'Bodega Coquimbo',
    quantity: 2,
    recordedAt: null,
    movements: [],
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

  beforeEach(() => {

    vi.resetAllMocks();

    vi.mocked(listExchanges)
      .mockResolvedValue([]);

    vi.mocked(getReturns)
      .mockResolvedValue({
        returns: [originalReturn],
        products: [],
        reception,
      });

    vi.mocked(createExchange)
      .mockResolvedValue(exchange);
  });

  it('recupera la devolución y recepción original', async () => {

    const { result } = renderHook(
      () => useExchange(15, 'Aprobado', true),
    );

    await act(async () => {
      await result.current.load();
    });

    expect(result.current.originalReturn)
      .toEqual(originalReturn);

    expect(result.current.quantity).toBe(2);

    expect(result.current.receptionConfirmed)
      .toBe(true);

    expect(result.current.canRegister)
      .toBe(false);
  });

  it('registra un cambio válido', async () => {

    const { result } = renderHook(
      () => useExchange(15, 'Aprobado', true),
    );

    await act(async () => {
      await result.current.load();
    });

    act(() => {
      result.current.setAvailability(product);
      result.current.setJustification(
        'Producto defectuoso',
      );
    });

    expect(result.current.canRegister)
      .toBe(true);

    await act(async () => {
      await result.current.submit();
    });

    expect(createExchange)
      .toHaveBeenCalledWith(15, {
        replacementProductId: 1,
        justification: 'Producto defectuoso',
      });

    expect(result.current.exchange)
      .toEqual(exchange);

    expect(result.current.canRegister)
      .toBe(false);
  });

  it('bloquea el registro sin stock', async () => {

    const { result } = renderHook(
      () => useExchange(15, 'Aprobado', true),
    );

    await act(async () => {
      await result.current.load();
    });

    act(() => {

      result.current.setAvailability({
        ...product,
        warehouses: [
          {
            ...product.warehouses[0],
            availableQuantity: 0,
          },
        ],
      });

      result.current.setJustification(
        'Producto defectuoso',
      );
    });

    expect(result.current.canRegister)
      .toBe(false);

    await act(async () => {
      await result.current.submit();
    });

    expect(createExchange)
      .not.toHaveBeenCalled();
  });

  it('bloquea el cambio sin recepción confirmada', async () => {

    vi.mocked(getReturns)
      .mockResolvedValue({
        returns: [originalReturn],
        products: [],
        reception: {
          ...reception,
          status: 'Pendiente de recepción',
          quantity: null,
        },
      });

    const { result } = renderHook(
      () => useExchange(15, 'Aprobado', true),
    );

    await act(async () => {
      await result.current.load();
    });

    act(() => {

      result.current.setAvailability(product);

      result.current.setJustification(
        'Producto defectuoso',
      );
    });

    expect(result.current.receptionConfirmed)
      .toBe(false);

    expect(result.current.canRegister)
      .toBe(false);
  });

  it('permite consultar un cambio de un caso cerrado', async () => {

    vi.mocked(listExchanges)
      .mockResolvedValue([exchange]);

    const { result } = renderHook(
      () => useExchange(15, 'Cerrado', true),
    );

    await act(async () => {
      await result.current.load();
    });

    expect(result.current.exchange)
      .toEqual(exchange);

    expect(result.current.canRegister)
      .toBe(false);

    expect(getReturns)
      .not.toHaveBeenCalled();
  });

  it('impide registrar cambios cuando el usuario no tiene permisos', async () => {

    const { result } = renderHook(
      () => useExchange(15, 'Aprobado', false),
    );

    await act(async () => {
      await result.current.load();
    });

    act(() => {
      result.current.setAvailability(product);

      result.current.setJustification(
        'Producto defectuoso',
      );
    });

    expect(result.current.loaded).toBe(true);

    expect(result.current.receptionConfirmed)
      .toBe(true);

    expect(result.current.sufficientStock)
      .toBe(true);

    expect(result.current.canRegister)
      .toBe(false);

    await act(async () => {
      await result.current.submit();
    });

    expect(createExchange)
      .not.toHaveBeenCalled();

    expect(result.current.error)
      .toBe(
        'Tu rol no permite registrar cambios de producto.',
      );
  });

});
