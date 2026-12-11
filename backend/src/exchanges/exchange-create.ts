import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { CreateExchangeDto } from './create-exchange.dto';
import { InventoryStockGateway } from './inventory-stock.gateway';
import { readExchangeCase, readExchanges, readReceivedQuantity } from './exchange-reader';
import { assertExchangeAllowed, assertReplacementAvailable } from './exchange-rules';
import { ExchangeRecord } from './exchange.types';
import { exchangeTables } from './exchange-tables';
import { NotFoundException } from '@nestjs/common';

export async function createExchangeRecord(manager: EntityManager, inventory: InventoryStockGateway,
  caseId: number, input: CreateExchangeDto) {
  const tables = exchangeTables(manager);
  const lockedCase = await manager.query(
    `SELECT id_reclamo FROM ${tables.cases} WHERE id_reclamo=$1 FOR UPDATE`, [caseId]);
  if (!lockedCase.length) throw new NotFoundException('El caso indicado no existe.');
  const context = await readExchangeCase(manager, caseId);
  const existing = await readExchanges(manager, caseId);
  assertExchangeAllowed(context, existing.length > 0);
  const received = await readReceivedQuantity(manager, context.returnId, context.originalProductId);
  if (received !== context.quantity) {
    throw new ConflictException('Inventario aún no confirma la recepción completa del producto original.');
  }
  const replacement = await inventory.findAvailability(input.replacementProductId, manager);
  if (!replacement) throw new NotFoundException('El producto de reemplazo no existe.');
  assertReplacementAvailable(replacement, context.quantity);
  const rows: ExchangeRecord[] = await manager.query(`INSERT INTO ${tables.exchanges}
    (id_reclamo,id_producto_nuevo,justificacion) VALUES ($1,$2,$3)
    RETURNING id_cambio AS id,id_reclamo AS "caseId",
      id_producto_nuevo AS "replacementProductId",justificacion AS justification`,
  [caseId, input.replacementProductId, input.justification]);
  if (!rows[0]) throw new Error('No se recuperó el cambio registrado.');
  return { ...rows[0], returnId: context.returnId, originalProductId: context.originalProductId,
    quantity: context.quantity, status: 'Pendiente de despacho' as const };
}
