import {
  assertExchangeAllowed,
} from '../../src/exchanges/exchange-rules';
import {
  ExchangeCaseContext,
} from '../../src/exchanges/exchange.types';
describe('HU-08: validación del caso de cambio', () => {
  const context: ExchangeCaseContext = {
    caseId: 15,
    caseType: 'Cambio',
    caseStatus: 'Aprobado',
    purchaseId: 25,
    orderId: 125,
    returnId: 30,
    purchaseItemId: 40,
    originalProductId: 1,
    quantity: 2,
    returnBelongsToCase: true,
  };
  it('permite un cambio para un caso válido', () => {
    expect(() =>
      assertExchangeAllowed(context, false),
    ).not.toThrow();
  });
  it('rechaza un caso inexistente', () => {
    expect(() =>
      assertExchangeAllowed(null, false),
    ).toThrow('El caso indicado no existe.');
  });
  it.each([
    'Reclamo',
    'Devolución',
    'Reembolso',
  ])('rechaza un caso de tipo %s', caseType => {
    expect(() =>
      assertExchangeAllowed(
        { ...context, caseType },
        false,
      ),
    ).toThrow('Solo los casos de tipo Cambio');
  });
  it.each([
    'Abierto',
    'En revisión',
    'Rechazado',
    'Cerrado',
  ])('rechaza un caso en estado %s', caseStatus => {
    expect(() =>
      assertExchangeAllowed(
        { ...context, caseStatus },
        false,
      ),
    ).toThrow('Solo se puede registrar un cambio para un caso aprobado');
  });
  it('impide registrar cambios duplicados', () => {
    expect(() =>
      assertExchangeAllowed(context, true),
    ).toThrow('El caso ya tiene un cambio registrado.');
  });
  it('rechaza un cambio sin devolución', () => {
    expect(() =>
      assertExchangeAllowed(
        { ...context, returnId: null },
        false,
      ),
    ).toThrow('Debes registrar primero la devolución');
  });
  it('rechaza una devolución ajena a los productos del caso', () => {
    expect(() =>
      assertExchangeAllowed(
        {
          ...context,
          returnBelongsToCase: false,
        },
        false,
      ),
    ).toThrow('La devolución no corresponde');
  });
  it.each([null, 0, -1, 1.5])(
    'rechaza una cantidad inválida: %s',
    quantity => {
      expect(() =>
        assertExchangeAllowed(
          { ...context, quantity },
          false,
        ),
      ).toThrow('La cantidad registrada en la devolución no es válida');
    },
  );
});
