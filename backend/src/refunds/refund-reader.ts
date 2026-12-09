import { EntityManager } from 'typeorm';
import { RequestEntity } from '../requests/request.entity';
import { RefundEntity } from './refund.entity';

export interface RefundSummary {
  id: number;
  caseId: number;
  purchaseId: number;
  customerId: number;
  amount: string;
  status: string;
  requestedAt: Date;
}

export interface RefundDetail {
  id: number;
  id_venta: number;
  id_pedido: number;
  monto: string;
  estado: string;
  motivo: string;
  fecha_solicitud: Date;
}

export function readRefunds(manager: EntityManager, caseId: number): Promise<RefundSummary[]> {
  return manager.createQueryBuilder(RefundEntity, 'refund')
    .innerJoin(RequestEntity, 'case', 'case.id = refund.caseId')
    .select('refund.id', 'id').addSelect('refund.caseId', 'caseId')
    .addSelect('case.purchaseId', 'purchaseId').addSelect('case.customerId', 'customerId')
    .addSelect('refund.amount', 'amount').addSelect('refund.status', 'status')
    .addSelect('refund.requestedAt', 'requestedAt')
    .where('refund.caseId = :caseId', { caseId }).getRawMany<RefundSummary>();
}

export async function readRefundById(manager: EntityManager, refundId: number): Promise<RefundDetail | null> {
  const refund = await manager.createQueryBuilder(RefundEntity, 'refund')
    .innerJoin(RequestEntity, 'case', 'case.id = refund.caseId')
    .innerJoin('venta', 'v', 'v.id_venta = case.purchaseId')
    .innerJoin('pedido', 'p', 'p.id_pedido = v.id_pedido')
    .select('refund.id', 'id')
    .addSelect('case.purchaseId', 'id_venta')
    .addSelect('p.id_pedido', 'id_pedido')
    .addSelect('refund.amount', 'monto')
    .addSelect('refund.status', 'estado')
    .addSelect('case.reason', 'motivo')
    .addSelect('refund.requestedAt', 'fecha_solicitud')
    .where('refund.id = :refundId', { refundId })
    .getRawOne<RefundDetail>();
  return refund ?? null;
}
