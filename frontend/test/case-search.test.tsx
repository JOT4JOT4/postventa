import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CaseList } from '../src/cases/CaseList';
import { CaseSummary } from '../src/cases/case-api';
import { normalizeCaseFilters } from '../src/cases/use-case-list';

const summaries: CaseSummary[] = [
  { id: 102, type: 'Cambio', status: 'En revisión', createdAt: '2026-10-26T10:00:00Z', purchaseId: 11, customerId: 21 },
  { id: 101, type: 'Reclamo', status: 'Abierto', createdAt: '2026-10-25T10:00:00Z', purchaseId: 10, customerId: 20 },
];

const fetchMock = vi.fn();
const response = (body: unknown, ok = true) => ({ ok, json: async () => body });
const requestedParams = (call: number) => new URL(fetchMock.mock.calls[call][0] as string).searchParams;

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
});

async function renderList() {
  fetchMock.mockResolvedValueOnce(response(summaries));
  render(<CaseList />);
  await screen.findByRole('table', { name: '2 casos registrados' });
  return userEvent.setup();
}

describe('HU-13: búsqueda y filtros del listado', () => {
  it('busca por identificador y muestra solo el resultado del servidor', async () => {
    const user = await renderList();
    fetchMock.mockResolvedValueOnce(response([summaries[1]]));
    await user.type(screen.getByLabelText('Identificador del caso'), '#101');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(await screen.findByRole('table', { name: '1 caso con los criterios aplicados' })).toBeInTheDocument();
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/postventa\/solicitudes\?id=101$/);
    expect(screen.queryByText('#102')).not.toBeInTheDocument();
  });

  it('combina tipo y estado en una sola consulta', async () => {
    const user = await renderList();
    fetchMock.mockResolvedValueOnce(response([summaries[0]]));
    await user.selectOptions(screen.getByLabelText('Tipo'), 'Cambio');
    await user.selectOptions(screen.getByLabelText('Estado'), 'En revisión');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    await screen.findByRole('table', { name: '1 caso con los criterios aplicados' });
    const params = requestedParams(1);
    expect(Object.fromEntries(params)).toEqual({ type: 'Cambio', status: 'En revisión' });
  });

  it('distingue "sin resultados" de "no hay casos" y permite volver al listado', async () => {
    const user = await renderList();
    fetchMock.mockResolvedValueOnce(response([]));
    await user.selectOptions(screen.getByLabelText('Estado'), 'Cerrado');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(await screen.findByText('No se encontraron casos que coincidan con los criterios de búsqueda.'))
      .toBeInTheDocument();
    expect(screen.queryByText('Aún no hay casos registrados.')).not.toBeInTheDocument();

    fetchMock.mockResolvedValueOnce(response(summaries));
    await user.click(screen.getByRole('button', { name: 'Ver todos los casos' }));
    await screen.findByRole('table', { name: '2 casos registrados' });
    expect(fetchMock.mock.calls[2][0]).toMatch(/\/postventa\/solicitudes$/);
    expect(screen.getByLabelText('Estado')).toHaveValue('');
  });

  it('limpia los controles y vuelve a consultar sin criterios', async () => {
    const user = await renderList();
    fetchMock.mockResolvedValueOnce(response([summaries[0]]));
    await user.type(screen.getByLabelText('Identificador del caso'), '102');
    await user.selectOptions(screen.getByLabelText('Tipo'), 'Cambio');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await screen.findByRole('table', { name: '1 caso con los criterios aplicados' });

    fetchMock.mockResolvedValueOnce(response(summaries));
    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    await screen.findByRole('table', { name: '2 casos registrados' });
    expect(fetchMock.mock.calls[2][0]).toMatch(/\/postventa\/solicitudes$/);
    expect(screen.getByLabelText('Identificador del caso')).toHaveValue('');
    expect(screen.getByLabelText('Tipo')).toHaveValue('');
  });

  it('valida el identificador antes de consultar al servidor', async () => {
    const user = await renderList();
    await user.type(screen.getByLabelText('Identificador del caso'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('El identificador debe ser un número entero positivo.');
    expect(screen.getByLabelText('Identificador del caso')).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('muestra el error del servidor ante un criterio rechazado', async () => {
    const user = await renderList();
    fetchMock.mockResolvedValueOnce(response({ message: 'El estado indicado no es válido.' }, false));
    await user.selectOptions(screen.getByLabelText('Estado'), 'Abierto');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('El estado indicado no es válido.');
  });
});

describe('normalizeCaseFilters', () => {
  it.each(['0', '-1', '1.5', '2147483648', 'abc'])('rechaza el identificador %s', (id) => {
    expect(normalizeCaseFilters({ id }).error).not.toBeNull();
  });

  it('omite criterios vacíos y normaliza el identificador', () => {
    expect(normalizeCaseFilters({ id: ' #007 ', type: '', status: 'Abierto' }))
      .toEqual({ filters: { id: '7', status: 'Abierto' }, error: null });
  });
});
