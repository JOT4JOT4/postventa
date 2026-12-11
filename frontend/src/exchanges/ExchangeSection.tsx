import { useState } from 'react';
import { useExchange } from './use-exchange';
import { ExchangeSummary } from './ExchangeSummary';
import { ExchangeForm } from './ExchangeForm';
import './exchange.css';

interface Props {
  caseId: number;
  status: string;
  canManage?: boolean;
  stepNumber?: string;
  requirement?: 'required' | 'optional';
}

export function ExchangeSection({ caseId, status, canManage = false, stepNumber = '06', requirement }: Props) {
  const form = useExchange(caseId, status, canManage);
  const [stockBusy, setStockBusy] = useState(false);
  const busy = form.busy || stockBusy;
  return (
    <section className="case-card exchange-card" aria-labelledby="exchange-heading" aria-busy={busy}>
      <h2 id="exchange-heading" className="card-title"><span>{stepNumber}</span> Cambio de producto
        {requirement && <small className={`action-requirement ${requirement}`}>
          {requirement === 'required' ? 'Obligatorio' : 'Opcional'}</small>}</h2>
      <p className="section-desc">{canManage
        ? 'Registra el reemplazo autorizado del producto original y consulta su disponibilidad en Inventario.'
        : 'Consulta los cambios registrados y la disponibilidad de productos en Inventario.'}</p>
      <button type="button" className="secondary-button" disabled={busy} onClick={() => void form.load()}>
        {form.busy ? 'Procesando cambio…' : form.loaded ? 'Actualizar cambio' : 'Consultar cambio'}</button>
      {form.error && <p role="alert" className="form-error">{form.error}</p>}
      {form.loaded && form.exchange ? <ExchangeSummary record={form.exchange} />
        : form.loaded && form.approved ? <ExchangeForm form={form} canManage={canManage} busy={busy} onStockBusy={setStockBusy} />
          : form.loaded ? <p className="exchange-notice">
            No hay cambios registrados. Solo pueden registrarse cuando el caso está aprobado.</p> : null}
    </section>
  );
}
