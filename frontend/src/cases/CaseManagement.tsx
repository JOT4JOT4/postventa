import { CaseStatus } from './CaseStatus';
import { CaseHistory } from './CaseHistory';
import { CaseInformation } from './CaseInformation';
import { CaseStatusForm } from './CaseStatusForm';
import { CaseResolutionForm } from './CaseResolutionForm';
import { getCaseActionsPolicy } from './case-actions';
import { useCaseManagement } from './use-case-management';
import { RefundSection } from '../refunds/RefundSection';
import { ReturnSection } from '../returns/ReturnSection';
import { ExchangeSection } from '../exchanges/ExchangeSection';

import './case-management.css';

interface CaseManagementProps {
  caseId: number;
  canManage?: boolean;
  canApprove?: boolean;
  canResolve?: boolean;
  canManageReturns?: boolean;
  canManageRefunds?: boolean;
  canManageExchanges?: boolean;
  onBack?: () => void;
}

export function CaseManagement({
  caseId,
  canManage = false,
  canApprove = canManage,
  canResolve = canManage,
  canManageReturns = canManage,
  canManageRefunds = canManage,
  canManageExchanges = canManage,
  onBack,
}: CaseManagementProps) {
  const management = useCaseManagement(caseId);

  const {
    caseDetail,
    history,
    loading,
    error,
    successMessage,
    reload,
  } = management;

  if (loading) {
    return (
      <main id="main-content" tabIndex={-1} className="postventa-page">
        <div className="case-management-layout">
          <p className="loading-indicator">Cargando información del caso #{caseId}…</p>
        </div>
      </main>
    );
  }

  if (error && !caseDetail) {
    return (
      <main id="main-content" tabIndex={-1} className="postventa-page">
        <div className="case-management-layout">
          <div className="error-panel" role="alert">
            <h2>Error al cargar el caso</h2>
            <p>{error}</p>
            <div className="error-actions">
              <button className="secondary-button" onClick={() => void reload()}>
                Reintentar
              </button>
              {onBack && (
                <button className="secondary-button" onClick={onBack}>
                  Volver a solicitudes
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!caseDetail) return null;

  const actions = getCaseActionsPolicy(caseDetail.status, caseDetail.type);

  return (
    <main id="main-content" tabIndex={-1} className="postventa-page">

      <div className="case-management-layout">
        <div className="case-top-bar">
          {onBack && (
            <button
              type="button"
              className="back-button"
              onClick={onBack}
              aria-label="Volver a solicitudes"
            >
              ← Volver a solicitudes
            </button>
          )}
          <span className="breadcrumb">POSTVENTA / CASO #{caseDetail.id}</span>
        </div>

        <header className="case-header">
          <div className="case-header-main">
            <h1>Caso #{caseDetail.id}</h1>
            <CaseStatus status={caseDetail.status} size="large" />
          </div>
          <p className="case-meta">
            Compra asociada: <strong>#{caseDetail.purchaseId}</strong> · Cliente: <strong>#{caseDetail.customerId}</strong>
            {caseDetail.createdAt && (
              <> · Registrado el: <span>{new Date(caseDetail.createdAt).toLocaleDateString('es-CL')}</span></>
            )}
          </p>
        </header>

        {error && <div role="alert" className="form-error">{error}</div>}
        {successMessage && <div role="status" className="form-success">{successMessage}</div>}

        <div className="case-grid">
          <div className="case-main-content">

            <CaseInformation caseDetail={caseDetail} />

            <CaseStatusForm
              management={management}
              canManage={canManage}
              canApprove={canApprove}
            />

            <CaseResolutionForm
              management={management}
              canManage={canResolve}
            />

            {actions.pendingNotice && (
              <section
                className="case-card case-actions-locked"
                aria-label="Acciones posteriores al aprobar"
              >
                <h2 className="card-title">
                  <span>05</span> Acciones posteriores
                </h2>

                <p className="resolution-locked-note">
                  {actions.pendingNotice}
                </p>
              </section>
            )}


            {actions.showReturn && (
              <ReturnSection
                key={`return-${caseDetail.id}`}
                caseId={caseDetail.id}
                status={caseDetail.status}
                canManage={canManageReturns}
                stepNumber={actions.returnStepNumber}
                requirement={
                  actions.returnRequirement === 'required'
                    ? 'required'
                    : 'optional'
                }
              />
            )}

            {caseDetail.type === 'Cambio' &&
              (caseDetail.status === 'Aprobado' ||
                caseDetail.status === 'Cerrado') && (
                <ExchangeSection
                  key={`exchange-${caseDetail.id}-${caseDetail.status}`}
                  caseId={caseDetail.id}
                  status={caseDetail.status}
                  canManage={canManageExchanges}
                  stepNumber="06"
                  requirement="required"
                />
              )}


            {actions.showRefund && (
              <RefundSection
                key={caseDetail.id}
                caseId={caseDetail.id}
                status={caseDetail.status}
                canManage={canManageRefunds}
                stepNumber={actions.refundStepNumber}
                requirement={
                  actions.refundRequirement === 'required'
                    ? 'required'
                    : 'optional'
                }
              />
            )}

          </div>

          {/* Lateral History */}
          <div className="case-sidebar-column">
            <CaseHistory history={history} />
          </div>
        </div>
      </div>
    </main>
  );
}
