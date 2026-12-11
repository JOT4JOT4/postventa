import { exchangeServiceFixture } from './exchange-service.fixture';

describe('HU-08: registro transaccional de cambios', () => {
  let f: ReturnType<typeof exchangeServiceFixture>;
  beforeEach(() => { f = exchangeServiceFixture(); });

  it('registra un cambio válido con bloqueo y sin escribir Inventario', async () => {
    f.prepareCreate();
    f.query.mockResolvedValueOnce([f.stored]);
    expect(await f.service.create(15, f.input)).toMatchObject({ ...f.stored,
      returnId: 30, originalProductId: 1, quantity: 2, status: 'Pendiente de despacho' });
    expect(f.transaction).toHaveBeenCalledWith('READ COMMITTED', expect.any(Function));
    expect(f.query).toHaveBeenNthCalledWith(1, expect.stringContaining('FOR UPDATE'), [15]);
    expect(f.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO "public"."cambio_producto"'),
      [15, 1, f.input.justification]);
    expect(f.inventory.findAvailability).toHaveBeenCalledWith(1, f.manager);
  });
  it('rechaza un caso inexistente', async () => {
    f.query.mockResolvedValueOnce([]);
    await expect(f.service.create(999, f.input)).rejects.toThrow('El caso indicado no existe');
    f.expectNoInsert();
  });
  it('rechaza un caso no aprobado', async () => {
    f.prepareCreate({ caseStatus: 'Abierto' });
    await expect(f.service.create(15, f.input)).rejects.toThrow('Solo se puede registrar un cambio');
    f.expectNoInsert();
  });
  it('impide duplicados', async () => {
    f.query.mockResolvedValueOnce([{ id_reclamo: 15 }]).mockResolvedValueOnce([f.context])
      .mockResolvedValueOnce([f.stored]);
    await expect(f.service.create(15, f.input)).rejects.toThrow('El caso ya tiene un cambio');
    f.expectNoInsert();
  });
  it.each([null, { quantity: '1', positiveDetails: true }])('rechaza recepción incompleta: %j', async received => {
    f.query.mockResolvedValueOnce([{ id_reclamo: 15 }]).mockResolvedValueOnce([f.context])
      .mockResolvedValueOnce([]).mockResolvedValueOnce(received ? [received] : []);
    await expect(f.service.create(15, f.input)).rejects.toThrow('recepción completa');
    f.expectNoInsert();
  });
  it('rechaza reemplazo inexistente', async () => {
    f.prepareCreate(); f.inventory.findAvailability.mockResolvedValue(null as never);
    await expect(f.service.create(15, f.input)).rejects.toThrow('El producto de reemplazo no existe');
    f.expectNoInsert();
  });
  it.each([false, true])('rechaza reemplazo sin condiciones: inactivo=%s', async inactive => {
    f.prepareCreate();
    f.inventory.findAvailability.mockResolvedValue({ ...f.product, active: !inactive,
      warehouses: inactive ? f.product.warehouses : [] });
    await expect(f.service.create(15, f.input)).rejects.toThrow(inactive ? 'inactivo' : 'stock suficiente');
    f.expectNoInsert();
  });
  it('oculta los errores de persistencia', async () => {
    f.query.mockRejectedValueOnce(new Error('Detalle interno de la base'));
    await expect(f.service.create(15, f.input)).rejects.toThrow('No fue posible registrar el cambio');
  });
});
