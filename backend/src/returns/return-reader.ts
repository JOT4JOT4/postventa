import { EntityManager } from 'typeorm';

export interface ReturnRecord {
  id: number; caseId: number; purchaseId: number; customerId: number;
  purchaseItemId: number; productId: number; productName: string;
  quantity: number; returnDate: string; reason: string;
}

export interface ReturnProduct {
  purchaseItemId: number; productId: number; productName: string;
  purchasedQuantity: number; availableQuantity: number;
}

export function readReturns(manager: EntityManager, caseId: number): Promise<ReturnRecord[]> {
  return manager.query(`SELECT d.id_devolucion AS id, d.id_reclamo AS "caseId",
    r.id_venta AS "purchaseId", r.id_cliente AS "customerId",
    d.id_detalle_ped AS "purchaseItemId", d.id_producto AS "productId",
    pr.nombre_producto AS "productName", d.cantidad AS quantity,
    to_char(d.fecha_devolucion, 'YYYY-MM-DD') AS "returnDate", d.motivo AS reason
    FROM devolucion d JOIN reclamo r ON r.id_reclamo=d.id_reclamo
    JOIN erp_compra_linea pr ON pr.id_detalle_ped=d.id_detalle_ped
    WHERE d.id_reclamo=$1 ORDER BY d.id_devolucion`, [caseId]);
}

export function readReturnProducts(manager: EntityManager, caseId: number): Promise<ReturnProduct[]> {
  return manager.query(`SELECT d.id_detalle_ped AS "purchaseItemId",
    d.id_producto AS "productId", d.nombre_producto AS "productName",
    d.cantidad AS "purchasedQuantity",
    greatest(d.cantidad-coalesce((SELECT sum(rt.cantidad) FROM devolucion rt
      WHERE rt.id_detalle_ped=d.id_detalle_ped),0),0)::integer AS "availableQuantity"
    FROM reclamo r JOIN erp_compra c ON c.id_compra=r.id_venta AND c.id_cliente=r.id_cliente
    JOIN erp_compra_linea d ON d.id_pedido=c.id_pedido
    JOIN registro_producto rp ON rp.id_reclamo=r.id_reclamo AND rp.id_detalle_ped=d.id_detalle_ped
    WHERE r.id_reclamo=$1 ORDER BY d.id_detalle_ped`, [caseId]);
}
