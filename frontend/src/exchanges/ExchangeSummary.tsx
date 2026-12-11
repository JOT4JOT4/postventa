import type { ExchangeRecord } from './exchange-api';

export function ExchangeSummary({ record }: { record: ExchangeRecord }) {
  const evidence = record.dispatchEvidence;
  return (
    <div className="exchange-summary">
      <p role="status">Cambio #{record.id} registrado · <strong>{record.status}</strong></p>
      <dl className="info-grid">
        <div><dt>Producto original</dt><dd>#{record.originalProductId}</dd></div>
        <div><dt>Producto de reemplazo</dt>
          <dd>{record.replacementProductId !== null ? `#${record.replacementProductId}` : 'No informado'}</dd></div>
        <div><dt>Cantidad</dt><dd>{record.quantity}</dd></div>
        <div><dt>Devolución asociada</dt><dd>#{record.returnId}</dd></div>
        <div><dt>Caso original</dt><dd>#{record.caseId}</dd></div>
      </dl>
      <p className="exchange-reason"><strong>Justificación del cambio</strong><br />
        {record.justification ?? 'No informada'}</p>
      <div className="exchange-inventory-box" role="group" aria-label="Evidencia de despacho en Inventario">
        <div className="exchange-inventory-header">
          <strong>Evidencia de despacho en Inventario</strong>
          <span className={`exchange-badge ${evidence?.status === 'Inconsistencia de despacho' ? 'unavailable' : 'pending'}`}>
            {evidence?.status ?? 'Pendiente de consulta'}</span>
        </div>
        {evidence ? <>
          <dl className="info-grid exchange-dispatch-grid">
            <div><dt>Cantidad solicitada</dt><dd>{evidence.expectedQuantity}</dd></div>
            <div><dt>Cantidad observada</dt><dd>{evidence.dispatchedQuantity ?? 'No determinada'}</dd></div>
            <div><dt>Movimientos asociados</dt><dd>{evidence.movementIds.length > 0
              ? evidence.movementIds.map(id => `#${id}`).join(', ') : 'Sin movimientos'}</dd></div>
          </dl>
          <p>{evidence.observation}</p>
          <p className="exchange-notice">La evidencia es informativa hasta confirmar el mecanismo de despacho con Inventario.</p>
        </> : <p>Utiliza Actualizar cambio para consultar los movimientos asociados al reemplazo.</p>}
      </div>
    </div>
  );
}
