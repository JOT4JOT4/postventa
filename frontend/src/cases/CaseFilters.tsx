import { FormEvent } from 'react';
import { REQUEST_TYPES } from '../requests/request-api';
import { CASE_STATUSES, CaseListFilters } from './case-api';
import './case-filters.css';

interface CaseFiltersProps {
  draft: CaseListFilters;
  error: string | null;
  onChange: (draft: CaseListFilters) => void;
  onApply: () => void;
  onClear: () => void;
}

/** Formulario de búsqueda por identificador y filtros por tipo y estado (HU-13). */
export function CaseFilters({ draft, error, onChange, onApply, onClear }: CaseFiltersProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApply();
  }

  return (
    <form className="case-filters" role="search" aria-label="Buscar y filtrar casos" onSubmit={handleSubmit} noValidate>
      <div className="case-filter-field">
        <label htmlFor="case-filter-id">Identificador del caso</label>
        <input
          id="case-filter-id"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Ej.: 100001"
          value={draft.id ?? ''}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'case-filter-error' : undefined}
          onChange={(event) => onChange({ ...draft, id: event.target.value })}
        />
      </div>
      <div className="case-filter-field">
        <label htmlFor="case-filter-type">Tipo</label>
        <select
          id="case-filter-type"
          value={draft.type ?? ''}
          onChange={(event) => onChange({ ...draft, type: event.target.value })}
        >
          <option value="">Todos los tipos</option>
          {REQUEST_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
        </select>
      </div>
      <div className="case-filter-field">
        <label htmlFor="case-filter-status">Estado</label>
        <select
          id="case-filter-status"
          value={draft.status ?? ''}
          onChange={(event) => onChange({ ...draft, status: event.target.value })}
        >
          <option value="">Todos los estados</option>
          {CASE_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
        </select>
      </div>
      <div className="case-filter-actions">
        <button type="submit" className="primary-button">Buscar</button>
        <button type="button" className="secondary-button" onClick={onClear}>Limpiar filtros</button>
      </div>
      {error && <p id="case-filter-error" className="case-filter-error" role="alert">{error}</p>}
    </form>
  );
}
