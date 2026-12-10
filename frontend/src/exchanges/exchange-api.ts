export interface WarehouseStock {
  warehouseId: number;
  warehouseName: string;
  warehouseAddress: string;
  availableQuantity: number;
  reservedQuantity: number;
}

export interface ProductAvailability {
  productId: number;
  productName: string;
  sku: string;
  active: boolean;
  warehouses: WarehouseStock[];
}

const apiUrl = (
  import.meta.env.VITE_API_BASE_URL ??
  'http://localhost:3000'
).replace(/\/$/, '');

export async function getProductAvailability(
  productId: number,
): Promise<ProductAvailability> {

  let response: Response;

  try {
    response = await fetch(
      `${apiUrl}/postventa/productos/${productId}/disponibilidad`,
      {
        credentials: 'include',
      },
    );
  } catch {
    throw new Error(
      'No se pudo conectar con el servidor de Postventa.',
    );
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as {
      message?: string | string[];
    };

    throw new Error(
      Array.isArray(body.message)
        ? body.message.join(' ')
        : body.message ??
          'No fue posible consultar la disponibilidad.',
    );
  }

  return response.json() as Promise<ProductAvailability>;
}

export type DispatchEvidenceStatus =
  | 'Sin evidencia'
  | 'Despacho parcial'
  | 'Evidencia compatible'
  | 'Inconsistencia de despacho';

export interface DispatchEvidence {
  status: DispatchEvidenceStatus;
  expectedQuantity: number;
  dispatchedQuantity: number | null;
  movementIds: number[];
  observation: string;
}


export interface ExchangeRecord {
  id: number;
  caseId: number | null;
  replacementProductId: number | null;
  justification: string | null;
  returnId: number;
  originalProductId: number;
  quantity: number;
  caseStatus?: string;
  status: string;
  dispatchEvidence?: DispatchEvidence;
}


export interface ExchangeInput {
  replacementProductId: number;
  justification: string;
}

async function exchangeRequest<T>(
  caseId: number,
  options?: RequestInit,
): Promise<T> {

  let response: Response;

  try {
    response = await fetch(
      `${apiUrl}/postventa/casos/${caseId}/cambios`,
      {
        ...options,
        credentials: 'include',
      },
    );

  } catch {
    throw new Error(
      'No se pudo conectar con el servidor de cambios. Inténtalo nuevamente.',
    );
  }

  if (!response.ok) {

    const error = await response.json()
      .catch(() => ({})) as {
        message?: string | string[];
      };

    throw new Error(
      Array.isArray(error.message)
        ? error.message.join(' ')
        : error.message ??
          'No fue posible completar la operación de cambio.',
    );
  }

  return response.json() as Promise<T>;
}

export function listExchanges(caseId: number) {
  return exchangeRequest<ExchangeRecord[]>(caseId);
}

export function createExchange(
  caseId: number,
  input: ExchangeInput,
) {
  return exchangeRequest<ExchangeRecord>(
    caseId,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    },
  );
}

