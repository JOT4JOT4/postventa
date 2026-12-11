import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';

/** Resultado del envío de una solicitud de reembolso a Finanzas. */
export type FinanceDelivery = 'enviado' | 'pendiente' | 'no_configurado';

export interface RefundToPublish {
  id: number;
  amount: string;
  requestedAt: Date | string;
}

/**
 * Publica `postventa/reembolso.solicitado/1` en el receptor de eventos de Finanzas
 * (`POST /api/finanzas/integracion/eventos`, cabecera `X-Api-Key`).
 *
 * El sobre es determinista por reembolso (mismo `id_evento`, `fecha` y `datos`), por lo
 * que un reenvío es equivalente y Finanzas lo deduplica en su Inbox.
 * Un fallo no revierte la solicitud ya guardada: queda `pendiente` y puede reenviarse.
 */
@Injectable()
export class FinanceRefundPublisher {
  private readonly logger = new Logger(FinanceRefundPublisher.name);

  async publish(refund: RefundToPublish): Promise<FinanceDelivery> {
    const url = process.env.FINANCE_EVENTS_URL?.trim();
    const apiKey = process.env.FINANCE_API_KEY?.trim();
    if (!url || !apiKey) return 'no_configurado';

    const timeout = Number(process.env.FINANCE_TIMEOUT_MS ?? 5000);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Api-Key': apiKey },
        body: JSON.stringify(buildRefundEvent(refund)),
        redirect: 'error',
        signal: AbortSignal.timeout(Number.isInteger(timeout) && timeout > 0 ? timeout : 5000),
      });
      void response.body?.cancel().catch(() => undefined);
      if (response.status === 200 || response.status === 201) return 'enviado';
      this.logger.warn(`Finanzas respondió HTTP ${response.status} al reembolso ${refund.id}.`);
    } catch {
      this.logger.warn(`No fue posible enviar el reembolso ${refund.id} a Finanzas.`);
    }
    return 'pendiente';
  }
}

/** UUID estable (formato v5) derivado del ID del reembolso. */
export function refundEventId(refundId: number): string {
  const hex = createHash('sha256').update(`postventa:reembolso.solicitado:${refundId}`).digest('hex');
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function buildRefundEvent(refund: RefundToPublish) {
  const amount = Number(refund.amount);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('El monto del reembolso debe ser un entero positivo en CLP.');
  }
  return {
    id_evento: refundEventId(refund.id),
    fuente: 'postventa',
    tipo: 'reembolso.solicitado',
    version: 1,
    fecha: new Date(refund.requestedAt).toISOString(),
    datos: { id_reembolso: refund.id, monto: amount },
  };
}
