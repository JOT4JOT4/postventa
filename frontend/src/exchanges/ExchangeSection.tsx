
import { useState } from 'react';

import { AvailabilitySection } from './AvailabilitySection';
import { useExchange } from './use-exchange';

import './exchange.css';

interface Props {
  caseId: number;
  status: string;
  canManage?: boolean;
  stepNumber?: string;
  requirement?: 'required' | 'optional';
}

export function ExchangeSection({
  caseId,
  status,
  canManage = false,
  stepNumber = '06',
  requirement,
}: Props) {

  const form = useExchange(
    caseId,
    status,
    canManage,
  );

  const [stockBusy, setStockBusy] = useState(false);

  const record = form.exchange;
  const original = form.originalReturn;

  const busy = form.busy || stockBusy;

  return (
    <section
      className="case-card exchange-card"
      aria-labelledby="exchange-heading"
      aria-busy={busy}
    >

      <h2 id="exchange-heading" className="card-title">

        <span>{stepNumber}</span> Cambio de producto

        {requirement && (
          <small
            className={`action-requirement ${requirement}`}
          >
            {requirement === 'required'
              ? 'Obligatorio'
              : 'Opcional'}
          </small>
        )}

      </h2>

      <p className="section-desc">
        {canManage
          ? 'Registra el reemplazo autorizado del producto original y consulta su disponibilidad en Inventario.'
          : 'Consulta los cambios registrados y la disponibilidad de productos en Inventario.'}
      </p>

      <button
        type="button"
        className="secondary-button"
        disabled={busy}
        onClick={() => void form.load()}
      >
        {form.busy
          ? 'Procesando cambio…'
          : form.loaded
            ? 'Actualizar cambio'
            : 'Consultar cambio'}
      </button>

      {form.error && (
        <p role="alert" className="form-error">
          {form.error}
        </p>
      )}

      {form.loaded && record ? (

        <div className="exchange-summary">

          <p role="status">
            Cambio #{record.id} registrado ·{' '}
            <strong>{record.status}</strong>
          </p>

          <dl className="info-grid">

            <div>
              <dt>Producto original</dt>
              <dd>#{record.originalProductId}</dd>
            </div>

            <div>
              <dt>Producto de reemplazo</dt>
              <dd>
                {record.replacementProductId !== null
                  ? `#${record.replacementProductId}`
                  : 'No informado'}
              </dd>
            </div>

            <div>
              <dt>Cantidad</dt>
              <dd>{record.quantity}</dd>
            </div>

            <div>
              <dt>Devolución asociada</dt>
              <dd>#{record.returnId}</dd>
            </div>

            <div>
              <dt>Caso original</dt>
              <dd>#{record.caseId}</dd>
            </div>

          </dl>

          <p className="exchange-reason">
            <strong>Justificación del cambio</strong>
            <br />
            {record.justification ?? 'No informada'}
          </p>

      <div
        className="exchange-inventory-box"
        role="group"
        aria-label="Evidencia de despacho en Inventario"
      >

        <div className="exchange-inventory-header">

          <strong>
            Evidencia de despacho en Inventario
          </strong>

          <span
            className={`exchange-badge ${
              record.dispatchEvidence?.status ===
                'Inconsistencia de despacho'
                ? 'unavailable'
                : 'pending'
            }`}
          >
            {record.dispatchEvidence?.status ??
              'Pendiente de consulta'}
          </span>

        </div>

        {record.dispatchEvidence ? (

          <>

            <dl className="info-grid exchange-dispatch-grid">

              <div>
                <dt>Cantidad solicitada</dt>
                <dd>
                  {record.dispatchEvidence.expectedQuantity}
                </dd>
              </div>

              <div>
                <dt>Cantidad observada</dt>
                <dd>
                  {record.dispatchEvidence.dispatchedQuantity
                    ?? 'No determinada'}
                </dd>
              </div>

              <div>
                <dt>Movimientos asociados</dt>
                <dd>
                  {record.dispatchEvidence.movementIds.length > 0
                    ? record.dispatchEvidence.movementIds
                        .map(id => `#${id}`)
                        .join(', ')
                    : 'Sin movimientos'}
                </dd>
              </div>

            </dl>

            <p>
              {record.dispatchEvidence.observation}
            </p>

            <p className="exchange-notice">
              La evidencia es informativa hasta confirmar
              el mecanismo de despacho con Inventario.
            </p>

          </>

        ) : (

          <p>
            Utiliza Actualizar cambio para consultar
            los movimientos asociados al reemplazo.
          </p>

        )}

      </div>


        </div>

      ) : form.loaded && form.approved ? (

        <div className="exchange-form-content">

          {original ? (

            <>
              <dl className="info-grid exchange-original">

                <div>
                  <dt>Producto original</dt>
                  <dd>
                    {original.productName} (#{original.productId})
                  </dd>
                </div>

                <div>
                  <dt>Cantidad a reemplazar</dt>
                  <dd>{form.quantity}</dd>
                </div>

                <div>
                  <dt>Devolución asociada</dt>
                  <dd>#{original.id}</dd>
                </div>

              </dl>

              <div className="exchange-inventory-box">

                <div className="exchange-inventory-header">

                  <strong>Recepción en Inventario</strong>

                  <span className={`exchange-badge ${
                      form.reception?.status === 'Recibida con daño'
                        ? 'unavailable'
                        : form.receptionConfirmed
                          ? 'available'
                          : 'pending'
                    }`}>
                    {form.reception?.status ??
                      'Recepción sin verificar'}
                  </span>

                </div>

                {!form.receptionConfirmed && (
                  <p>
                    Debe confirmarse la recepción completa
                    del producto original antes de registrar
                    el cambio.
                  </p>
                )}

              </div>
            </>

          ) : (
            <p className="exchange-notice">
              {canManage
                ? 'Debes registrar primero la devolución del producto original.'
                : 'El caso todavía no tiene una devolución registrada.'}
            </p>
          )}

          <AvailabilitySection
            embedded
            disabled={form.busy}
            onAvailabilityChange={form.setAvailability}
            onBusyChange={setStockBusy}
          />

          {form.availability && form.quantity > 0 && (

            <p className={`exchange-notice exchange-stock-message ${
                form.sufficientStock
                  ? 'stock-sufficient'
                  : 'stock-insufficient'
              }`}>
              {form.sufficientStock
                ? 'Existe stock suficiente para solicitar el reemplazo.'
                : 'No se puede confirmar stock suficiente para la cantidad solicitada.'}
            </p>

          )}


          {canManage ? (

            <form
              className="exchange-registration-form"
              onSubmit={event => {
                event.preventDefault();
                void form.submit();
              }}
            >

              <div className="field-group">

                <label htmlFor="exchange-justification">
                  Justificación del cambio
                </label>

                <textarea
                  id="exchange-justification"
                  required
                  rows={3}
                  maxLength={2000}
                  value={form.justification}
                  disabled={busy}
                  onChange={event =>
                    form.setJustification(event.target.value)
                  }
                />

                <p className="char-count">
                  {form.justification.length}/2000
                </p>

              </div>

              <div className="card-actions">

                <button
                  type="submit"
                  className="primary-button"
                  disabled={!form.canRegister || busy}
                >
                  Registrar cambio
                </button>

              </div>

            </form>

          ) : (

            <p className="resolution-locked-note">
              Tu rol permite consultar los cambios registrados,
              pero no registrar nuevos cambios.
            </p>

          )}


        </div>

      ) : form.loaded ? (

        <p className="exchange-notice">
          No hay cambios registrados. Solo pueden
          registrarse cuando el caso está aprobado.
        </p>

      ) : null}

    </section>
  );
}
