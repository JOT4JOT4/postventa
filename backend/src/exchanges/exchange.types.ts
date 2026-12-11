
export interface ExchangeCaseContext {
  caseId: number;
  caseType: string | null;
  caseStatus: string;
  purchaseId: number;
  orderId: number;
  returnId: number | null;
  purchaseItemId: number | null;
  originalProductId: number | null;
  quantity: number | null;
  returnBelongsToCase: boolean;
}

export interface ExchangeRecord {
  id: number;
  caseId: number | null;
  replacementProductId: number | null;
  justification: string | null;
}

export type ExchangeStatus =
  | 'Pendiente de despacho'
  | 'Reemplazo despachado'
  | 'Finalizado';


export interface ExchangeDispatchMovement {
  movementId: number;
  detailId: number;
  returnId: number;
  orderId: number;
  employeeId: number;
  productId: number;
  warehouseId: number;
  quantity: number;
  registeredAt: Date;
}

export type DispatchEvidenceStatus =
  | 'Sin evidencia'
  | 'Despacho parcial'
  | 'Evidencia compatible'
  | 'Inconsistencia de despacho';

export interface ExpectedDispatch {
  returnId: number;
  orderId: number;
  productId: number;
  quantity: number;
}

export interface DispatchEvidence {
  status: DispatchEvidenceStatus;
  expectedQuantity: number;
  dispatchedQuantity: number | null;
  movementIds: number[];
  observation: string;
}
