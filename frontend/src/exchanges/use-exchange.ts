import { useRef, useState } from 'react';
import { createExchange, listExchanges, ExchangeRecord, ProductAvailability } from './exchange-api';
import { getReturns, ProductReturn, ReturnReception } from '../returns/return-api';

export function useExchange(caseId: number, status: string, canManage = false) {
  const [exchanges, setExchanges] = useState<ExchangeRecord[]>([]);
  const [originalReturn, setOriginalReturn] = useState<ProductReturn | null>(null);
  const [reception, setReception] = useState<ReturnReception | null>(null);
  const [availability, setAvailability] = useState<ProductAvailability | null>(null);
  const [justification, setJustification] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const approved = status === 'Aprobado';
  const exchange = exchanges.length === 1 ? exchanges[0] : null;
  const quantity = originalReturn?.quantity ?? 0;
  const receptionConfirmed = originalReturn !== null && reception !== null
    && ['Recibida apta', 'Recibida con daño'].includes(reception.status)
    && reception.quantity === quantity;
  const sufficientStock = availability?.active === true && Number.isInteger(quantity) && quantity > 0
    && availability.warehouses.some(warehouse => Number.isSafeInteger(warehouse.availableQuantity)
      && Number.isSafeInteger(warehouse.reservedQuantity) && warehouse.availableQuantity >= quantity
      && warehouse.reservedQuantity >= 0);
  const canRegister = canManage && approved && loaded && !busy && exchanges.length === 0
    && receptionConfirmed && sufficientStock && justification.trim().length > 0
    && justification.trim().length <= 2000;

  async function operation(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No fue posible completar el cambio.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function load() {
    return operation(async () => {
      setLoaded(false);
      setAvailability(null);
      setOriginalReturn(null);
      setReception(null);
      setExchanges([]);
      const rows = await listExchanges(caseId);
      setExchanges(rows);
      if (rows.length > 1) {
        throw new Error('El caso tiene varios cambios registrados. Debe revisarse su información.');
      }
      if (rows.length === 0 && approved) {
        const data = await getReturns(caseId);
        if (data.returns.length > 1) {
          throw new Error('El caso tiene varias devoluciones. Debe revisarse su información.');
        }
        setOriginalReturn(data.returns[0] ?? null);
        setReception(data.reception ?? null);
      }
      setLoaded(true);
    });
  }

  function submit() {
    if (inFlight.current) return;
    if (!canManage) {
      setError('Tu rol no permite registrar cambios de producto.');
      return;
    }
    if (!canRegister || !availability) {
      setError('Verifica la devolución, recepción, disponibilidad y justificación antes de registrar el cambio.');
      return;
    }
    return operation(async () => {
      const record = await createExchange(caseId, {
        replacementProductId: availability.productId, justification: justification.trim(),
      });
      setExchanges([record]);
    });
  }

  return { exchange, exchanges, originalReturn, reception, receptionConfirmed, quantity,
    availability, setAvailability, justification, setJustification, sufficientStock,
    canRegister, approved, loaded, busy, error, load, submit };
}
