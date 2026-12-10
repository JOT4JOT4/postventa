
import { ConflictException } from '@nestjs/common';

import { CaseStatus } from '../cases/case.types';

import { RequestType } from '../requests/request.types';

import type {
  DispatchEvidence,
} from './exchange.types';

export interface ExchangeClosureContext {
  caseType: string | null;
  currentStatus: CaseStatus;
  nextStatus: CaseStatus;
  exchangeCount: number;
  dispatchEvidence: DispatchEvidence | null;
  dispatchContractConfirmed: boolean;
}

export function assertExchangeClosureAllowed(
  context: ExchangeClosureContext,
): void {

  if (context.caseType !== RequestType.Exchange) {
    return;
  }

  if (context.nextStatus !== CaseStatus.Closed) {
    return;
  }

  if (context.currentStatus !== CaseStatus.Approved) {

    throw new ConflictException(
      'El caso de cambio debe estar aprobado antes de cerrarse.',
    );
  }

  if (context.exchangeCount === 0) {

    throw new ConflictException(
      'Debes registrar el cambio de producto antes de cerrar el caso.',
    );
  }

  if (context.exchangeCount !== 1) {

    throw new ConflictException(
      'El caso tiene una cantidad inconsistente de cambios registrados.',
    );
  }

  const evidence = context.dispatchEvidence;

  if (
    !evidence ||
    evidence.status === 'Sin evidencia'
  ) {

    throw new ConflictException(
      'No existe evidencia del despacho del reemplazo.',
    );
  }

  if (evidence.status === 'Despacho parcial') {

    throw new ConflictException(
      'El reemplazo todavía no ha sido despachado completamente.',
    );
  }

  if (evidence.status === 'Inconsistencia de despacho') {

    throw new ConflictException(
      'Existe una inconsistencia en el despacho del reemplazo.',
    );
  }

  if (
    evidence.status !== 'Evidencia compatible' ||
    !Number.isSafeInteger(evidence.expectedQuantity) ||
    evidence.expectedQuantity <= 0 ||
    evidence.dispatchedQuantity !== evidence.expectedQuantity ||
    evidence.movementIds.length !== 1 ||
    !evidence.movementIds.every(
      id => Number.isSafeInteger(id) && id > 0,
    )
  ) {

    throw new ConflictException(
      'La evidencia de despacho no permite confirmar el reemplazo.',
    );
  }

  if (!context.dispatchContractConfirmed) {

    throw new ConflictException(
      'El mecanismo de despacho aún no ha sido confirmado con Inventario.',
    );
  }
}
