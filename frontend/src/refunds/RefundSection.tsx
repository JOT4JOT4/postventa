import { useRefund } from './use-refund';
import './refund.css';

interface Props {
  caseId: number;
  status: string;
  canManage?: boolean;
  stepNumber?: string;
  requirement?: 'required' | 'optional';
}

export function RefundSection({ caseId, status, canManage = true, stepNumber = '06', requirement }: Props) {
  const form = useRefund(caseId);
  const approved = status === 'Aprobado';
  return (
    <section className="case-card refund-card" aria-labelledby="refund-heading" aria-busy={form.busy}>
      <h2 id="refund-heading" className="card-title">
        <span>{stepNumber}</span> Solicitud de reembolso
        {requirement && (
          <small className={`action-requirement ${requirement}`}>
            {requirement === 'required' ? 'Obligatorio' : 'Opcional'}
          </small>
        )}
      </h2>
      <p className="section-desc">Registra la solicitud asociada al caso. El registro queda pendiente de procesamiento.</p>
      <button type="button" className="secondary-button" disabled={form.busy} onClick={() => void form.load()}>
        {form.busy ? 'Procesando reembolso…' : form.loaded ? 'Actualizar reembolso' : 'Consultar reembolso'}
      </button>
      {form.error && <p role="alert" className="form-error">{form.error}</p>}
      {form.loaded && form.refund ? (
        <div className="refund-summary">
          <p role="status">Solicitud de reembolso #{form.refund.id} · <strong>{form.refund.status}</strong></p>
          <dl className="info-grid">
            <div><dt>Monto solicitado</dt><dd>{Number(form.refund.amount).toLocaleString('es-CL', {
              style: 'currency', currency: 'CLP', maximumFractionDigits: 0,
            })}</dd></div>
            <div><dt>Caso</dt><dd>#{form.refund.caseId}</dd></div>
            <div><dt>Compra original</dt><dd>#{form.refund.purchaseId}</dd></div>
            <div><dt>Cliente</dt><dd>#{form.refund.customerId}</dd></div>
            <div><dt>Fecha de solicitud</dt><dd><time dateTime={form.refund.requestedAt}>
              {new Date(form.refund.requestedAt).toLocaleString('es-CL')}
            </time></dd></div>
          </dl>
        </div>
      ) : form.loaded && approved && canManage ? (
        <form className="refund-form" onSubmit={event => { event.preventDefault(); void form.submit(); }}>
          <div className="field-group">
            <label htmlFor="refund-amount">Monto a reembolsar</label>
            <input id="refund-amount" type="text" inputMode="numeric" required maxLength={13}
              value={form.amount} disabled={form.busy} aria-describedby="refund-amount-help"
              onChange={event => form.setAmount(event.target.value)} />
            <small id="refund-amount-help">Pesos chilenos enteros, sin puntos ni decimales. Se informa a Finanzas al registrar.</small>
          </div>
          <div className="card-actions"><button type="submit" className="primary-button"
            disabled={form.busy || !form.amount.trim()}>Registrar solicitud de reembolso</button></div>
        </form>
      ) : form.loaded ? (
        <p className="refund-notice">
          {approved && !canManage
            ? 'Tu rol permite consultar el caso, pero no registrar una solicitud de reembolso.'
            : 'No hay reembolso registrado. Solo puede solicitarse cuando el caso esté aprobado.'}
        </p>
      ) : null}
    </section>
  );
}
