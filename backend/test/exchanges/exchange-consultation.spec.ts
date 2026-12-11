import { exchangeServiceFixture } from './exchange-service.fixture';

describe('HU-08: consulta del cambio y sus egresos', () => {
  let f: ReturnType<typeof exchangeServiceFixture>;
  beforeEach(() => { f = exchangeServiceFixture(); });
  it('consulta usando el pedido 125 y no la venta 25', async () => {
    f.prepareRead();
    const result = await f.service.findByCase(15);
    expect(result[0]).toMatchObject({ ...f.stored, status: 'Despacho sin verificar',
      dispatchEvidence: { status: 'Sin evidencia' } });
    expect(f.query).toHaveBeenNthCalledWith(1, 'SET TRANSACTION READ ONLY');
    expect(f.query).toHaveBeenNthCalledWith(4, expect.stringContaining('m.id_pedido = $2'), [30, 125]);
    f.expectNoInsert();
  });
  it('devuelve lista vacía si no hay cambio', async () => {
    f.query.mockResolvedValueOnce([]).mockResolvedValueOnce([f.context]).mockResolvedValueOnce([]);
    expect(await f.service.findByCase(15)).toEqual([]);
  });
  it('rechaza un caso inexistente', async () => {
    f.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    await expect(f.service.findByCase(999)).rejects.toThrow('El caso indicado no existe');
  });
  it('permite consultar casos cerrados', async () => {
    f.prepareRead([], { caseStatus: 'Cerrado' });
    expect((await f.service.findByCase(15))[0].caseStatus).toBe('Cerrado');
  });
  it.each([
    ['Evidencia compatible', { quantity: 2 }],
    ['Despacho parcial', { quantity: 1 }],
    ['Inconsistencia de despacho', { productId: 3 }],
  ])('conserva evidencia: %s', async (status, override) => {
    f.prepareRead([{ ...f.movement, ...override }]);
    expect((await f.service.findByCase(15))[0].dispatchEvidence.status).toBe(status);
  });
  it('rechaza un pedido sin correspondencia', async () => {
    f.prepareRead([], { orderId: 0 });
    await expect(f.service.findByCase(15)).rejects.toThrow('información incompleta');
  });
  it('rechaza cambios duplicados', async () => {
    f.query.mockResolvedValueOnce([]).mockResolvedValueOnce([f.context])
      .mockResolvedValueOnce([f.stored, f.stored]);
    await expect(f.service.findByCase(15)).rejects.toThrow('varios cambios registrados');
  });
});
