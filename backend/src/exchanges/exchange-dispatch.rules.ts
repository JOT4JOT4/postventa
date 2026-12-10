
import type {
  DispatchEvidence,
  ExchangeDispatchMovement,
  ExpectedDispatch,
} from './exchange.types';

export function evaluateDispatchEvidence(
  movements: ExchangeDispatchMovement[],
  expected: ExpectedDispatch,
): DispatchEvidence {

  const movementIds = [
    ...new Set(
      movements.map(movement => movement.movementId),
    ),
  ];

  function inconsistent(
    observation: string,
  ): DispatchEvidence {

    return {
      status: 'Inconsistencia de despacho',
      expectedQuantity: expected.quantity,
      dispatchedQuantity: null,
      movementIds,
      observation,
    };
  }

  if (
    !Number.isSafeInteger(expected.quantity) ||
    expected.quantity <= 0
  ) {
    return inconsistent(
      'La cantidad esperada del reemplazo no es válida.',
    );
  }

  if (movements.length === 0) {

    return {
      status: 'Sin evidencia',
      expectedQuantity: expected.quantity,
      dispatchedQuantity: 0,
      movementIds: [],
      observation:
        'No se encontraron egresos asociados al reemplazo.',
    };
  }

  const processedDetails = new Set<number>();

  let dispatchedQuantity = 0;

  for (const movement of movements) {

    if (
      movement.returnId !== expected.returnId ||
      movement.orderId !== expected.orderId
    ) {
      return inconsistent(
        'El movimiento no corresponde al pedido y devolución esperados.',
      );
    }

    if (movement.productId !== expected.productId) {

      return inconsistent(
        'El egreso contiene un producto diferente al reemplazo solicitado.',
      );
    }

    if (
      !Number.isSafeInteger(movement.quantity) ||
      movement.quantity <= 0
    ) {
      return inconsistent(
        'El egreso contiene una cantidad no válida.',
      );
    }

    if (processedDetails.has(movement.detailId)) {

      return inconsistent(
        'Se encontraron detalles de movimiento duplicados.',
      );
    }

    processedDetails.add(movement.detailId);

    dispatchedQuantity += movement.quantity;

    if (!Number.isSafeInteger(dispatchedQuantity)) {
      return inconsistent(
        'La cantidad acumulada del despacho no es válida.',
      );
    }
  }

  if (movementIds.length > 1) {

    return inconsistent(
      'Existen varios egresos asociados al reemplazo. Se requiere revisión.',
    );
  }

  if (dispatchedQuantity > expected.quantity) {

    return inconsistent(
      'La cantidad despachada supera la cantidad solicitada.',
    );
  }
  if (dispatchedQuantity < expected.quantity) {

    return {
      status: 'Despacho parcial',
      expectedQuantity: expected.quantity,
      dispatchedQuantity,
      movementIds,
      observation:
        'La cantidad despachada es inferior a la cantidad solicitada.',
    };
  }

  return {
    status: 'Evidencia compatible',
    expectedQuantity: expected.quantity,
    dispatchedQuantity,
    movementIds,
    observation:
      'El egreso coincide con el producto y cantidad del reemplazo.',
  };
}
