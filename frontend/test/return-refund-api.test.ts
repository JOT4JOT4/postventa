
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  getReturns,
  createReturn,
} from '../src/returns/return-api';

import {
  listRefunds,
  createRefund,
} from '../src/refunds/refund-api';

describe('Autenticación HTTP de devoluciones y reembolsos', () => {

  const fetchMock = vi.fn();

  const returnInput = {
    purchaseItemId: 40,
    quantity: 2,
    returnDate: '2026-12-09',
    reason: 'Producto defectuoso',
  };

  beforeEach(() => {

    fetchMock.mockReset();

    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('envía credenciales al consultar devoluciones', async () => {

    const data = {
      returns: [],
      products: [],
      reception: null,
    };

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => data,
    });

    const result = await getReturns(15);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/postventa/solicitudes/15/devoluciones',
      ),
      expect.objectContaining({
        credentials: 'include',
      }),
    );

    expect(result).toEqual(data);
  });

  it('envía credenciales al registrar devoluciones', async () => {

    const data = {
      id: 30,
      caseId: 15,
      ...returnInput,
    };

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => data,
    });

    const result = await createReturn(
      15,
      returnInput,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/postventa/solicitudes/15/devoluciones',
      ),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(returnInput),
      }),
    );

    expect(result).toEqual(data);
  });

  it('envía credenciales al consultar reembolsos', async () => {

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    const result = await listRefunds(15);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/postventa/solicitudes/15/reembolsos',
      ),
      expect.objectContaining({
        credentials: 'include',
      }),
    );

    expect(result).toEqual([]);
  });

  it('envía credenciales al registrar reembolsos', async () => {

    const data = {
      id: 10,
      caseId: 15,
      amount: '10000.00',
    };

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => data,
    });

    const result = await createRefund(
      15,
      '10000.00',
    );

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/postventa/solicitudes/15/reembolsos',
      ),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: '10000.00',
        }),
      }),
    );

    expect(result).toEqual(data);
  });
});
