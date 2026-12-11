
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  listExchanges,
  createExchange,
} from '../src/exchanges/exchange-api';

describe('HU-08: autenticación del cliente HTTP de cambios', () => {

  const fetchMock = vi.fn();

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

  beforeEach(() => {

    fetchMock.mockReset();

    vi.stubGlobal('fetch', fetchMock);
    window.sessionStorage.setItem('rrhh_access_token', 'test-bearer');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('envía bearer token al consultar cambios', async () => {

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => [exchange],
    });

    const result = await listExchanges(15);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/postventa/casos/15/cambios',
      ),
      expect.objectContaining({
        headers: expect.any(Headers),
      }),
    );
    expect((fetchMock.mock.calls[0][1].headers as Headers).get('Authorization')).toBe('Bearer test-bearer');

    expect(
      fetchMock.mock.calls[0][1].method ?? 'GET',
    ).toBe('GET');

    expect(result).toEqual([exchange]);
  });

  it('envía bearer token y conserva el contrato POST al registrar cambios', async () => {

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => exchange,
    });

    const result = await createExchange(15, input);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/postventa/casos/15/cambios',
      ),
      expect.objectContaining({
        method: 'POST',
        headers: expect.any(Headers),
        body: JSON.stringify(input),
      }),
    );
    expect((fetchMock.mock.calls[0][1].headers as Headers).get('Authorization')).toBe('Bearer test-bearer');

    expect(result).toEqual(exchange);
  });
});
