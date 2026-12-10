import { useCallback, useEffect, useRef, useState } from 'react';
import { CaseListFilters, CaseSummary, listCases } from './case-api';

const MAX_CASE_ID = 2147483647;

/**
 * Normaliza el borrador de búsqueda (HU-13): recorta el ID, admite el prefijo "#" del
 * listado y omite criterios vacíos. Devuelve un mensaje si el ID no es un entero válido.
 */
export function normalizeCaseFilters(draft: CaseListFilters): { filters: CaseListFilters; error: string | null } {
  const id = (draft.id ?? '').trim().replace(/^#/, '');
  if (id && (!/^\d+$/.test(id) || Number(id) < 1 || Number(id) > MAX_CASE_ID)) {
    return { filters: {}, error: 'El identificador debe ser un número entero positivo.' };
  }
  const filters: CaseListFilters = {};
  if (id) filters.id = String(Number(id));
  if (draft.type) filters.type = draft.type;
  if (draft.status) filters.status = draft.status;
  return { filters, error: null };
}

export function useCaseList() {
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<CaseListFilters>({});
  const [draft, setDraft] = useState<CaseListFilters>({});
  const [filterError, setFilterError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  const loadCases = useCallback(async () => {
    // Solo la última consulta actualiza la vista si el usuario cambia filtros rápido.
    const requestId = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await listCases(filters);
      if (requestId === latestRequest.current) setCases(result);
    } catch (err) {
      if (requestId === latestRequest.current) {
        setError(err instanceof Error ? err.message : 'Error al cargar los casos.');
      }
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  const applyFilters = () => {
    const result = normalizeCaseFilters(draft);
    setFilterError(result.error);
    if (!result.error) setFilters(result.filters);
  };

  const clearFilters = () => {
    setDraft({});
    setFilterError(null);
    setFilters({});
  };

  return {
    cases, loading, error, reload: loadCases,
    draft, setDraft, filterError, applyFilters, clearFilters,
    hasFilters: Object.keys(filters).length > 0,
  };
}
