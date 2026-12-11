import { AvailabilitySection } from './AvailabilitySection';
import type { useExchange } from './use-exchange';

interface Props {
  form: ReturnType<typeof useExchange>;
  canManage: boolean;
  busy: boolean;
  onStockBusy: (busy: boolean) => void;
}

export function ExchangeForm({ form, canManage, busy, onStockBusy }: Props) {
  const original = form.originalReturn;
  return (
    <div className="exchange-form-content">
      {original ? <>
        <dl className="info-grid exchange-original">
          <div><dt>Producto original</dt><dd>{original.productName} (#{original.productId})</dd></div>
          <div><dt>Cantidad a reemplazar</dt><dd>{form.quantity}</dd></div>
          <div><dt>Devolución asociada</dt><dd>#{original.id}</dd></div>
        </dl>
        <div className="exchange-inventory-box">
          <div className="exchange-inventory-header"><strong>Recepción en Inventario</strong>
            <span className={`exchange-badge ${form.reception?.status === 'Recibida con daño'
              ? 'unavailable' : form.receptionConfirmed ? 'available' : 'pending'}`}>
              {form.reception?.status ?? 'Recepción sin verificar'}</span>
          </div>
          {!form.receptionConfirmed && <p>Debe confirmarse la recepción completa del producto original antes de registrar el cambio.</p>}
        </div>
      </> : <p className="exchange-notice">{canManage
        ? 'Debes registrar primero la devolución del producto original.'
        : 'El caso todavía no tiene una devolución registrada.'}</p>}
      <AvailabilitySection embedded disabled={form.busy}
        onAvailabilityChange={form.setAvailability} onBusyChange={onStockBusy} />
      {form.availability && form.quantity > 0 && <p className={`exchange-notice exchange-stock-message ${
        form.sufficientStock ? 'stock-sufficient' : 'stock-insufficient'}`}>
        {form.sufficientStock ? 'Existe stock suficiente para solicitar el reemplazo.'
          : 'No se puede confirmar stock suficiente para la cantidad solicitada.'}</p>}
      {canManage ? <form className="exchange-registration-form" onSubmit={event => {
        event.preventDefault(); void form.submit();
      }}>
        <div className="field-group">
          <label htmlFor="exchange-justification">Justificación del cambio</label>
          <textarea id="exchange-justification" required rows={3} maxLength={2000}
            value={form.justification} disabled={busy}
            onChange={event => form.setJustification(event.target.value)} />
          <p className="char-count">{form.justification.length}/2000</p>
        </div>
        <div className="card-actions"><button type="submit" className="primary-button"
          disabled={!form.canRegister || busy}>Registrar cambio</button></div>
      </form> : <p className="resolution-locked-note">
        Tu rol permite consultar los cambios registrados, pero no registrar nuevos cambios.</p>}
    </div>
  );
}
