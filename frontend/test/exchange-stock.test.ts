import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useExchange } from '../src/exchanges/use-exchange';
import { listExchanges } from '../src/exchanges/exchange-api';
import { getReturns } from '../src/returns/return-api';

vi.mock('../src/exchanges/exchange-api', () => ({ listExchanges: vi.fn(), createExchange: vi.fn() }));
vi.mock('../src/returns/return-api', () => ({ getReturns: vi.fn() }));

describe('Stock neto disponible para reemplazo', () => {
  beforeEach(() => {
    vi.mocked(listExchanges).mockResolvedValue([]);
    vi.mocked(getReturns).mockResolvedValue({ returns: [{ id: 1, quantity: 6 }],
      reception: { status: 'Recibida apta', quantity: 6 }, products: [] } as never);
  });
  it('permite registrar 6 unidades cuando Inventario informa 8 disponibles y 3 reservadas', async () => {
    const { result } = renderHook(() => useExchange(15, 'Aprobado', true));
    await act(async () => { await result.current.load(); });
    act(() => {
      result.current.setAvailability({ productId: 41, productName: 'Reemplazo ficticio', sku: 'PRUEBA', active: true,
        warehouses: [{ warehouseId: 1, warehouseName: 'Bodega', warehouseAddress: '',
          availableQuantity: 8, reservedQuantity: 3 }] });
      result.current.setJustification('Producto original defectuoso');
    });
    expect(result.current.sufficientStock).toBe(true);
    expect(result.current.canRegister).toBe(true);
  });
});
