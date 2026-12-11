import { buildRefundEvent, FinanceRefundPublisher, refundEventId } from '../../src/refunds/finance-refund.publisher';

describe('Envío de reembolsos a Finanzas (reembolso.solicitado v1)', () => {
  const refund = { id: 9001, amount: '25000.00', requestedAt: new Date('2026-12-08T15:00:00.000Z') };
  const env = { ...process.env };
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    process.env.FINANCE_EVENTS_URL = 'http://finanzas-api:3000/api/finanzas/integracion/eventos';
    process.env.FINANCE_API_KEY = 'clave-ficticia-de-pruebas-0123456789abcdef';
  });
  afterAll(() => { process.env = env; });

  it('construye el sobre acordado con monto entero CLP', () => {
    expect(buildRefundEvent(refund)).toEqual({
      id_evento: refundEventId(9001), fuente: 'postventa', tipo: 'reembolso.solicitado', version: 1,
      fecha: '2026-12-08T15:00:00.000Z', datos: { id_reembolso: 9001, monto: 25000 },
    });
  });

  it('usa un UUID estable por reembolso para que el reenvío sea equivalente', () => {
    expect(refundEventId(9001)).toBe(refundEventId(9001));
    expect(refundEventId(9001)).not.toBe(refundEventId(9002));
    expect(refundEventId(9001)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('rechaza importes con decimales', () => {
    expect(() => buildRefundEvent({ ...refund, amount: '10.50' })).toThrow();
  });

  it('envía con X-Api-Key y confirma con 201 o 200', async () => {
    fetchMock.mockResolvedValue({ status: 201, body: null });
    await expect(new FinanceRefundPublisher().publish(refund)).resolves.toBe('enviado');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(process.env.FINANCE_EVENTS_URL);
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json', 'X-Api-Key': process.env.FINANCE_API_KEY });
    expect(JSON.parse(init.body).datos).toEqual({ id_reembolso: 9001, monto: 25000 });
  });

  it('deja el envío pendiente ante un error o una caída de Finanzas', async () => {
    fetchMock.mockResolvedValueOnce({ status: 503, body: null }).mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const publisher = new FinanceRefundPublisher();
    await expect(publisher.publish(refund)).resolves.toBe('pendiente');
    await expect(publisher.publish(refund)).resolves.toBe('pendiente');
  });

  it('no intenta enviar si la integración no está configurada', async () => {
    delete process.env.FINANCE_API_KEY;
    await expect(new FinanceRefundPublisher().publish(refund)).resolves.toBe('no_configurado');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
