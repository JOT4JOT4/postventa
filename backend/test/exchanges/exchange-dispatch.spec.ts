
import { EntityManager } from 'typeorm';

import {
  readDispatchMovements,
} from '../../src/exchanges/exchange-reader';

describe('HU-08: consulta de egresos de reemplazo', () => {

  const query = jest.fn();

  const manager = {
    query,
  } as unknown as EntityManager;

  const movement = {
    movementId: 200,
    detailId: 500,
    returnId: 30,
    orderId: 25,
    employeeId: 10,
    productId: 1,
    warehouseId: 2,
    quantity: 2,
    registeredAt: new Date(
      '2026-12-10T03:00:00Z',
    ),
  };

  beforeEach(() => {
    query.mockReset();
  });

  it('recupera los movimientos asociados al cambio', async () => {

    query.mockResolvedValue([movement]);

    const result = await readDispatchMovements(
      manager,
      30,
      25,
    );

    expect(result).toEqual([movement]);

    expect(query).toHaveBeenCalledTimes(1);
  });

  it('consulta por devolución y pedido original', async () => {

    query.mockResolvedValue([]);

    await readDispatchMovements(
      manager,
      30,
      25,
    );

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining(
        'm.id_devolucion = $1',
      ),
      [30, 25],
    );

    expect(query.mock.calls[0][0])
      .toContain('m.id_pedido = $2');
  });

  it('consulta únicamente egresos completados', async () => {

    query.mockResolvedValue([]);

    await readDispatchMovements(
      manager,
      30,
      25,
    );

    const sql = query.mock.calls[0][0];

    expect(sql).toContain(
      "m.tipo_operacion = 'EGRESO'",
    );

    expect(sql).toContain(
      "m.estado = 'COMPLETADO'",
    );
  });

  it('devuelve un arreglo vacío si no hay egresos', async () => {

    query.mockResolvedValue([]);

    const result = await readDispatchMovements(
      manager,
      30,
      25,
    );

    expect(result).toEqual([]);
  });

  it('conserva todos los detalles para detectar inconsistencias', async () => {

    const unexpectedProduct = {
      ...movement,
      detailId: 501,
      productId: 3,
      quantity: 1,
    };

    query.mockResolvedValue([
      movement,
      unexpectedProduct,
    ]);

    const result = await readDispatchMovements(
      manager,
      30,
      25,
    );

    expect(result).toEqual([
      movement,
      unexpectedProduct,
    ]);
  });

  it('realiza exclusivamente una consulta de lectura', async () => {

    query.mockResolvedValue([]);

    await readDispatchMovements(
      manager,
      30,
      25,
    );

    const sql = String(
      query.mock.calls[0][0],
    ).trim();

    expect(sql).toMatch(/^SELECT\b/i);

    expect(sql).not.toMatch(
      /\b(INSERT|UPDATE|DELETE|TRUNCATE|ALTER|DROP)\b/i,
    );
  });
});
