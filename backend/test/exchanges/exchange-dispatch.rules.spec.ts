
import {
  evaluateDispatchEvidence,
} from '../../src/exchanges/exchange-dispatch.rules';

import type {
  ExchangeDispatchMovement,
  ExpectedDispatch,
} from '../../src/exchanges/exchange.types';

describe('HU-08: validación de evidencia de despacho', () => {

  const expected: ExpectedDispatch = {
    returnId: 30,
    orderId: 25,
    productId: 1,
    quantity: 2,
  };

  const movement: ExchangeDispatchMovement = {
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

  it('informa cuando no existe evidencia de despacho', () => {

    const result = evaluateDispatchEvidence(
      [],
      expected,
    );

    expect(result.status).toBe(
      'Sin evidencia',
    );

    expect(result.dispatchedQuantity).toBe(0);
  });

  it('reconoce un egreso compatible con el reemplazo', () => {

    const result = evaluateDispatchEvidence(
      [movement],
      expected,
    );

    expect(result.status).toBe(
      'Evidencia compatible',
    );

    expect(result.dispatchedQuantity).toBe(2);

    expect(result.movementIds).toEqual([200]);
  });

  it('detecta un despacho parcial', () => {

    const result = evaluateDispatchEvidence(
      [{
        ...movement,
        quantity: 1,
      }],
      expected,
    );

    expect(result.status).toBe(
      'Despacho parcial',
    );

    expect(result.dispatchedQuantity).toBe(1);
  });

  it('detecta un despacho superior a lo solicitado', () => {

    const result = evaluateDispatchEvidence(
      [{
        ...movement,
        quantity: 3,
      }],
      expected,
    );

    expect(result.status).toBe(
      'Inconsistencia de despacho',
    );
  });

  it('rechaza un producto diferente', () => {

    const result = evaluateDispatchEvidence(
      [{
        ...movement,
        productId: 3,
      }],
      expected,
    );

    expect(result.status).toBe(
      'Inconsistencia de despacho',
    );
  });

  it('rechaza un pedido diferente', () => {

    const result = evaluateDispatchEvidence(
      [{
        ...movement,
        orderId: 99,
      }],
      expected,
    );

    expect(result.status).toBe(
      'Inconsistencia de despacho',
    );
  });

  it('rechaza una devolución diferente', () => {

    const result = evaluateDispatchEvidence(
      [{
        ...movement,
        returnId: 99,
      }],
      expected,
    );

    expect(result.status).toBe(
      'Inconsistencia de despacho',
    );
  });

  it.each([0, -1, 1.5])(
    'rechaza una cantidad de egreso inválida: %s',
    quantity => {

      const result = evaluateDispatchEvidence(
        [{
          ...movement,
          quantity,
        }],
        expected,
      );

      expect(result.status).toBe(
        'Inconsistencia de despacho',
      );
    },
  );

  it('detecta detalles duplicados', () => {

    const result = evaluateDispatchEvidence(
      [
        movement,
        movement,
      ],
      expected,
    );

    expect(result.status).toBe(
      'Inconsistencia de despacho',
    );

    expect(result.observation).toContain(
      'duplicados',
    );
  });

  it('requiere revisión si existen varios egresos', () => {

    const result = evaluateDispatchEvidence(
      [
        {
          ...movement,
          quantity: 1,
        },
        {
          ...movement,
          movementId: 201,
          detailId: 501,
          quantity: 1,
        },
      ],
      expected,
    );

    expect(result.status).toBe(
      'Inconsistencia de despacho',
    );

    expect(result.movementIds).toEqual(
      [200, 201],
    );
  });

  it('permite varios detalles del mismo movimiento', () => {

    const result = evaluateDispatchEvidence(
      [
        {
          ...movement,
          quantity: 1,
        },
        {
          ...movement,
          detailId: 501,
          quantity: 1,
        },
      ],
      expected,
    );

    expect(result.status).toBe(
      'Evidencia compatible',
    );

    expect(result.dispatchedQuantity).toBe(2);

    expect(result.movementIds).toEqual([200]);
  });

  it('rechaza una cantidad esperada inválida', () => {

    const result = evaluateDispatchEvidence(
      [movement],
      {
        ...expected,
        quantity: 0,
      },
    );

    expect(result.status).toBe(
      'Inconsistencia de despacho',
    );
  });
});
