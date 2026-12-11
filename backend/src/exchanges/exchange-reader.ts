
import { EntityManager } from 'typeorm';
import { exchangeTables } from './exchange-tables';

import {
  ExchangeCaseContext,
  ExchangeRecord,
  ExchangeDispatchMovement,
} from './exchange.types';

export async function readExchangeCase(
  manager: EntityManager,
  caseId: number,
): Promise<ExchangeCaseContext | null> {

  const tables = exchangeTables(manager);
  const rows: ExchangeCaseContext[] =
    await manager.query(
      `SELECT
        r.id_reclamo AS "caseId",
        r.estado AS "caseStatus",
        r.id_venta AS "purchaseId",
        v.id_pedido AS "orderId",
        reg.tipo AS "caseType",
        d.id_devolucion AS "returnId",
        d.id_detalle_ped AS "purchaseItemId",
        d.id_producto AS "originalProductId",
        d.cantidad AS quantity,
        EXISTS (
          SELECT 1
          FROM ${tables.items} rp
          WHERE rp.id_reclamo = r.id_reclamo
            AND rp.id_detalle_ped = d.id_detalle_ped
        ) AS "returnBelongsToCase"
      FROM ${tables.cases} r
      JOIN ${tables.sales} v ON v.id_compra = r.id_venta
      LEFT JOIN ${tables.registrations} reg
        ON reg.id_reclamo = r.id_reclamo
      LEFT JOIN ${tables.returns} d
        ON d.id_reclamo = r.id_reclamo
      WHERE r.id_reclamo = $1`,
      [caseId],
    );

  return rows[0] ?? null;
}

export async function readExchanges(
  manager: EntityManager,
  caseId: number,
): Promise<ExchangeRecord[]> {

  const tables = exchangeTables(manager);
  return manager.query(
    `SELECT
      id_cambio AS id,
      id_reclamo AS "caseId",
      id_producto_nuevo AS "replacementProductId",
      justificacion AS justification
    FROM ${tables.exchanges}
    WHERE id_reclamo = $1
    ORDER BY id_cambio ASC`,
    [caseId],
  );
}

export async function readReceivedQuantity(
  manager: EntityManager,
  returnId: number,
  productId: number,
): Promise<number | null> {

  const tables = exchangeTables(manager);
  const rows: {
    quantity: string;
    positiveDetails: boolean;
  }[] = await manager.query(
    `SELECT
      COALESCE(SUM(d.cantidad), 0) AS quantity,
      COALESCE(
        BOOL_AND(d.cantidad > 0),
        false
      ) AS "positiveDetails"
    FROM ${tables.movements} m
    JOIN ${tables.details} d
      ON d.id_movimiento = m.id_movimiento
    WHERE m.id_devolucion = $1
      AND d.id_producto = $2
      AND m.tipo_operacion = 'DEVOLUCION'
      AND m.estado = 'COMPLETADO'`,
    [returnId, productId],
  );

  const result = rows[0];

  if (!result || !result.positiveDetails) {
    return null;
  }

  const quantity = Number(result.quantity);

  return Number.isSafeInteger(quantity)
    ? quantity
    : null;
}

export async function readDispatchMovements(
  manager: EntityManager,
  returnId: number,
  orderId: number,
): Promise<ExchangeDispatchMovement[]> {
  const tables = exchangeTables(manager);
  return manager.query(
    `SELECT
      m.id_movimiento AS "movementId",
      d.id_detalle AS "detailId",
      m.id_devolucion AS "returnId",
      m.id_pedido AS "orderId",
      m.id_empleado AS "employeeId",
      d.id_producto AS "productId",
      d.id_bodega AS "warehouseId",
      d.cantidad AS quantity,
      m.fecha_registro AS "registeredAt"
    FROM ${tables.movements} m
    JOIN ${tables.details} d
      ON d.id_movimiento = m.id_movimiento
    WHERE m.id_devolucion = $1
      AND m.id_pedido = $2
      AND m.tipo_operacion = 'EGRESO'
      AND m.estado = 'COMPLETADO'
    ORDER BY
      m.fecha_registro ASC,
      m.id_movimiento ASC,
      d.id_detalle ASC`,
    [returnId, orderId],
  );
}

