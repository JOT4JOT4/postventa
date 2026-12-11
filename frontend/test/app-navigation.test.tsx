import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App';
import { CaseDetail, CaseSummary } from '../src/cases/case-api';

const summaries: CaseSummary[] = [
  { id: 101, type: 'Reclamo', status: 'Abierto', createdAt: '2026-10-25T10:00:00Z', purchaseId: 10, customerId: 20 },
];

const detail = (id: number): CaseDetail => ({
  id, purchaseId: 10, customerId: 20, reason: 'Faltan piezas.', description: null,
  status: 'Abierto', type: 'Reclamo', createdAt: '2026-10-25T10:00:00Z', items: [30], resolution: null,
});

const response = (body: unknown, ok = true) => ({ ok, json: async () => body });

let userRole: 'Administrador' | 'Coordinador' | 'Operador' = 'Administrador';
const fetchMock = vi.fn(async (url: string, _options?: RequestInit) => {
  void _options;
  const path = new URL(url).pathname;
  if (path === '/auth/me' || path === '/auth/session') {
    return response({ id: 'user-123', name: 'Usuario de prueba', role: userRole });
  }
  if (path === '/postventa/solicitudes') return response(summaries);
  const historyMatch = /^\/postventa\/solicitudes\/(\d+)\/historial$/.exec(path);
  if (historyMatch) return response([]);
  const detailMatch = /^\/postventa\/solicitudes\/(\d+)$/.exec(path);
  if (detailMatch) return response(detail(Number(detailMatch[1])));
  return response({ message: 'Ruta no esperada en la prueba.' }, false);
});

const requestedPaths = () => fetchMock.mock.calls.map(([url]) => new URL(url).pathname);

function openAt(url: string) {
  window.history.replaceState(null, '', url);
  return render(<App />);
}

beforeEach(() => {
  userRole = 'Administrador';
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockClear();
});

describe('HU-12: navegación por hash (App)', () => {
  it('mantiene el formulario de registro como página de inicio', async () => {
    openAt('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Registrar solicitud' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registrar solicitud' })).toHaveAttribute('aria-current', 'page');
  });

  it('ofrece enlaces a ambas secciones después de validar la sesión', async () => {
    openAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Registrar solicitud' });
    const nav = screen.getByRole('navigation', { name: 'Secciones de Postventa' });
    expect(nav).toContainElement(screen.getByRole('link', { name: 'Casos' }));
    expect(screen.getByRole('link', { name: 'Casos' })).toHaveAttribute('href', '#/casos');
    expect(screen.getByRole('link', { name: 'Registrar solicitud' })).toHaveAttribute('href', '#/');
    expect(screen.getByRole('link', { name: 'Indicadores' })).toHaveAttribute('href', '#/indicadores');
  });

  it('oculta Indicadores del Operador', async () => {
    userRole = 'Operador';
    openAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Registrar solicitud' });
    expect(screen.queryByRole('link', { name: 'Indicadores' })).not.toBeInTheDocument();
  });

  it('abre Indicadores para roles permitidos', async () => {
    openAt('/#/indicadores');
    expect(await screen.findByRole(
      'heading',
      { level: 1, name: 'Indicadores de Postventa' },
      { timeout: 10000 },
    )).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Indicadores' })).toHaveAttribute('aria-current', 'page');
  });

  it('bloquea el acceso directo a Indicadores al Operador', async () => {
    userRole = 'Operador';
    openAt('/#/indicadores');
    expect(await screen.findByRole(
      'heading',
      { level: 1, name: 'Acceso restringido' },
      { timeout: 10000 },
    )).toBeInTheDocument();
    await waitFor(() => expect(requestedPaths()).not.toContain('/powerbi/postventa/embed-config'));
  });

  it('muestra el listado en #/casos, abre el detalle y vuelve al listado', async () => {
    openAt('/#/casos');
    expect(await screen.findByRole('heading', { level: 1, name: 'Casos de Postventa' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Casos' })).toHaveAttribute('aria-current', 'page');

    const user = userEvent.setup();
    await user.click(await screen.findByRole('link', { name: 'Ver detalle del caso #101' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Caso #101' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/casos/101');
    expect(requestedPaths()).toEqual(expect.arrayContaining([
      '/postventa/solicitudes/101', '/postventa/solicitudes/101/historial',
    ]));

    await user.click(screen.getByRole('button', { name: 'Volver a solicitudes' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Casos de Postventa' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/casos');
  });

  it('abre directamente el detalle desde #/casos/:id', async () => {
    openAt('/#/casos/7');
    expect(await screen.findByRole('heading', { level: 1, name: 'Caso #7' })).toBeInTheDocument();
  });

  it('convierte el enlace anterior ?caseId= en la ruta por hash', async () => {
    openAt('/?caseId=5');
    expect(await screen.findByRole('heading', { level: 1, name: 'Caso #5' })).toBeInTheDocument();
    expect(window.location.search).toBe('');
    expect(window.location.hash).toBe('#/casos/5');
  });

  it('consume el token firmado del enlace y lo elimina de la URL', async () => {
    openAt('/?sso_token=token-de-prueba#/casos');
    expect(await screen.findByRole('heading', { level: 1, name: 'Casos de Postventa' })).toBeInTheDocument();
    expect(window.location.search).toBe('');
    const sessionCall = fetchMock.mock.calls.find(([url]) => new URL(url).pathname === '/auth/session');
    expect(sessionCall).toBeDefined();
    expect(JSON.parse(sessionCall![1]?.body as string)).toEqual({ token: 'token-de-prueba' });
  });

  it.each(['/#/casos/abc', '/#/casos/0', '/#/casos/2147483648', '/#/otra'])(
    'muestra "Página no encontrada" para %s sin consultar el backend',
    async (url) => {
      openAt(url);
      expect(await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeInTheDocument();
      await waitFor(() => expect(requestedPaths()).not.toContain('/postventa/solicitudes'));
    },
  );
});
