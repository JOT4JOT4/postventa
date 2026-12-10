import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import {
  ProductAvailability,
} from './inventory-stock.gateway';

import { CaseStatus } from '../cases/case.types';
import { RequestType } from '../requests/request.types';
import { ExchangeCaseContext } from './exchange.types';

export function assertReplacementAvailable(
  product: ProductAvailability,
  quantity: number,
): void {

  if (
    !Number.isInteger(quantity) ||
    quantity <= 0 ||
    quantity > 2147483647
  ) {
    throw new BadRequestException(
      'La cantidad del cambio no es válida.',
    );
  }

  if (!product.active) {
    throw new BadRequestException(
      'El producto de reemplazo está inactivo.',
    );
  }

  const validWarehouses = product.warehouses.filter(
    warehouse =>
      Number.isSafeInteger(warehouse.availableQuantity) &&
      Number.isSafeInteger(warehouse.reservedQuantity) &&
      warehouse.availableQuantity >= 0 &&
      warehouse.reservedQuantity >= 0,
  );

  const sufficientStock = validWarehouses.some(
    warehouse =>
      Math.max(
        0,
        warehouse.availableQuantity -
          warehouse.reservedQuantity,
      ) >= quantity,
  );

  if (sufficientStock) {
    return;
  }

  const possibleStock = validWarehouses.some(
    warehouse =>
      warehouse.availableQuantity >= quantity,
  );

  if (possibleStock) {
    throw new ConflictException(
      'No se puede garantizar la disponibilidad debido a las reservas existentes.',
    );
  }

  throw new ConflictException(
    'No existe stock suficiente para realizar el cambio.',
  );
}

export function assertExchangeAllowed(
  context: ExchangeCaseContext | null,
  hasExistingExchange: boolean,
): asserts context is ExchangeCaseContext & {
  returnId: number;
  purchaseItemId: number;
  originalProductId: number;
  quantity: number;
} {

  if (!context) {
    throw new NotFoundException(
      'El caso indicado no existe.',
    );
  }

  if (context.caseType !== RequestType.Exchange) {
    throw new BadRequestException(
      'Solo los casos de tipo Cambio permiten registrar un reemplazo.',
    );
  }

  if (context.caseStatus !== CaseStatus.Approved) {
    throw new BadRequestException(
      'Solo se puede registrar un cambio para un caso aprobado.',
    );
  }

  if (hasExistingExchange) {
    throw new ConflictException(
      'El caso ya tiene un cambio registrado.',
    );
  }

  if (
    context.returnId === null ||
    context.originalProductId === null ||
    context.purchaseItemId === null
  ) {
    throw new BadRequestException(
      'Debes registrar primero la devolución del producto original.',
    );
  }

  if (!context.returnBelongsToCase) {
    throw new BadRequestException(
      'La devolución no corresponde a un producto asociado al caso.',
    );
  }

  if (
    context.quantity === null ||
    !Number.isInteger(context.quantity) ||
    context.quantity <= 0 ||
    context.quantity > 2147483647
  ) {
    throw new BadRequestException(
      'La cantidad registrada en la devolución no es válida.',
    );
  }
}

