
import { CaseStatus } from '../../src/cases/case.types';

import {
  assertExchangeClosureAllowed,
} from '../../src/exchanges/exchange-closure.rules';

import type {
  ExchangeClosureContext,
} from '../../src/exchanges/exchange-closure.rules';

import type {
  DispatchEvidence,
} from '../../src/exchanges/exchange.types';

describe('HU-14: protección del cierre de cambios', () => {

  const evidence: DispatchEvidence = {
    status: 'Evidencia compatible',
    expectedQuantity: 2,
    dispatchedQuantity: 2,
    movementIds: [200],
    observation: 'El egreso coincide con el reemplazo.',
  };

  const validContext: ExchangeClosureContext = {
    caseType: 'Cambio',
    currentStatus: CaseStatus.Approved,
    nextStatus: CaseStatus.Closed,
    exchangeCount: 1,
    dispatchEvidence: evidence,
    dispatchContractConfirmed: true,
  };

  it('permite cerrar un cambio correctamente completado', () => {

    expect(() =>
      assertExchangeClosureAllowed(validContext),
    ).not.toThrow();
  });

  it.each([
    'Reclamo',
    'Devolución',
    'Reembolso',
  ])('no modifica las reglas de %s', caseType => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        caseType,
        exchangeCount: 0,
        dispatchEvidence: null,
        dispatchContractConfirmed: false,
      }),
    ).not.toThrow();
  });

  it('no interviene una transición que no sea de cierre', () => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        currentStatus: CaseStatus.InReview,
        nextStatus: CaseStatus.Approved,
        exchangeCount: 0,
        dispatchEvidence: null,
        dispatchContractConfirmed: false,
      }),
    ).not.toThrow();
  });

  it('impide cerrar un cambio no aprobado', () => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        currentStatus: CaseStatus.InReview,
      }),
    ).toThrow(
      'El caso de cambio debe estar aprobado',
    );
  });

  it('impide cerrar un caso sin cambio registrado', () => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        exchangeCount: 0,
      }),
    ).toThrow(
      'Debes registrar el cambio de producto',
    );
  });

  it('impide cerrar un caso con cambios duplicados', () => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        exchangeCount: 2,
      }),
    ).toThrow(
      'cantidad inconsistente de cambios',
    );
  });

  it('impide cerrar un cambio sin evidencia', () => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        dispatchEvidence: null,
      }),
    ).toThrow(
      'No existe evidencia del despacho',
    );
  });

  it('impide cerrar un cambio sin egresos asociados', () => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        dispatchEvidence: {
          ...evidence,
          status: 'Sin evidencia',
          dispatchedQuantity: 0,
          movementIds: [],
        },
      }),
    ).toThrow(
      'No existe evidencia del despacho',
    );
  });

  it('impide cerrar un despacho parcial', () => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        dispatchEvidence: {
          ...evidence,
          status: 'Despacho parcial',
          dispatchedQuantity: 1,
        },
      }),
    ).toThrow(
      'no ha sido despachado completamente',
    );
  });

  it('impide cerrar un despacho inconsistente', () => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        dispatchEvidence: {
          ...evidence,
          status: 'Inconsistencia de despacho',
          dispatchedQuantity: null,
        },
      }),
    ).toThrow(
      'Existe una inconsistencia',
    );
  });

  it('rechaza evidencia con cantidades incompatibles', () => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        dispatchEvidence: {
          ...evidence,
          dispatchedQuantity: 3,
        },
      }),
    ).toThrow(
      'La evidencia de despacho no permite confirmar',
    );
  });

  it('rechaza evidencia sin identificador de movimiento', () => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        dispatchEvidence: {
          ...evidence,
          movementIds: [],
        },
      }),
    ).toThrow(
      'La evidencia de despacho no permite confirmar',
    );
  });

  it('impide cerrar sin confirmar el mecanismo de Inventario', () => {

    expect(() =>
      assertExchangeClosureAllowed({
        ...validContext,
        dispatchContractConfirmed: false,
      }),
    ).toThrow(
      'El mecanismo de despacho aún no ha sido confirmado',
    );
  });
});
