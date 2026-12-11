import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { readExchangeCase, readExchanges, readDispatchMovements } from './exchange-reader';
import { evaluateDispatchEvidence } from './exchange-dispatch.rules';

export async function readExchangeRecords(manager: EntityManager, caseId: number) {
  const context = await readExchangeCase(manager, caseId);
  if (!context) throw new NotFoundException('El caso indicado no existe.');
  if (context.caseType !== 'Cambio') throw new BadRequestException('El caso indicado no es de tipo Cambio.');
  const exchanges = await readExchanges(manager, caseId);
  if (!exchanges.length) return [];
  if (exchanges.length > 1) {
    throw new ConflictException('El caso tiene varios cambios registrados. Se requiere revisión.');
  }
  if (context.returnId === null || context.originalProductId === null || context.quantity === null
    || !context.returnBelongsToCase || !Number.isSafeInteger(context.quantity) || context.quantity <= 0
    || !Number.isSafeInteger(context.orderId) || context.orderId <= 0) {
    throw new ConflictException('El cambio tiene información incompleta en su devolución asociada.');
  }
  const exchange = exchanges[0];
  if (exchange.replacementProductId === null || !Number.isSafeInteger(exchange.replacementProductId)
    || exchange.replacementProductId <= 0) {
    throw new ConflictException('El cambio no tiene un producto de reemplazo válido.');
  }
  const movements = await readDispatchMovements(manager, context.returnId, context.orderId);
  const dispatchEvidence = evaluateDispatchEvidence(movements, { returnId: context.returnId,
    orderId: context.orderId, productId: exchange.replacementProductId, quantity: context.quantity });
  return [{ ...exchange, returnId: context.returnId, originalProductId: context.originalProductId,
    quantity: context.quantity, caseStatus: context.caseStatus,
    status: 'Despacho sin verificar' as const, dispatchEvidence }];
}
