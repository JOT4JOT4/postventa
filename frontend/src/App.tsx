import { lazy, Suspense, useEffect, useState } from 'react';
import { CaseList } from './cases/CaseList';
import { CaseManagement } from './cases/CaseManagement';
import { RegistrationForm } from './requests/RegistrationForm';
import { ModuleHeader } from './layout/ModuleHeader';
import { captureLaunchToken, closeSession, initializeSession, roleLabel, RRHH_PORTAL_URL, UserRole } from './auth/auth-api';
import type { AuthenticatedUser } from './auth/auth-api';

const IndicadoresPostventa = lazy(() => import('./modules/postventa/pages/IndicadoresPostventa'));

type Route =
  | { name: 'registration' }
  | { name: 'cases' }
  | { name: 'case'; id: number }
  | { name: 'indicators' }
  | { name: 'not-found' };

const MAX_CASE_ID = 2147483647;

function parseCaseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return id >= 1 && id <= MAX_CASE_ID ? id : null;
}

function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '');
  if (path === '') return { name: 'registration' };
  if (path === '/casos') return { name: 'cases' };
  if (path === '/indicadores') return { name: 'indicators' };
  const match = /^\/casos\/([^/]+)$/.exec(path);
  const id = match ? parseCaseId(match[1]) : null;
  return id !== null ? { name: 'case', id } : { name: 'not-found' };
}

/** Convierte los enlaces anteriores `?caseId=N` (HU-04) en la ruta `#/casos/N`. */
function initialRoute(): Route {
  if (captureLaunchToken()) return { name: 'registration' };
  const url = new URL(window.location.href);
  const legacyId = parseCaseId(url.searchParams.get('caseId') ?? '');
  if (legacyId !== null) {
    url.searchParams.delete('caseId');
    url.hash = `#/casos/${legacyId}`;
    window.history.replaceState(window.history.state, '', url.toString());
  }
  return parseRoute(window.location.hash);
}

function navigate(hash: string) {
  window.location.hash = hash;
}

function App() {
  const [route, setRoute] = useState<Route>(initialRoute);
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  useEffect(() => {
    const onHashChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let active = true;
    void initializeSession().then(
      (authenticatedUser) => {
        if (active) {
          setUser(authenticatedUser);
          setAuthLoading(false);
        }
      },
      (error: unknown) => {
        if (active) {
          setAuthError(error instanceof Error ? error.message : 'No fue posible validar el acceso.');
          setAuthLoading(false);
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setAuthError('Tu sesión de RRHH venció o ya no tiene acceso activo a Postventa.');
    };
    window.addEventListener('postventa:unauthorized', onUnauthorized);
    return () => window.removeEventListener('postventa:unauthorized', onUnauthorized);
  }, []);

  const logout = () => {
    closeSession();
    setUser(null);
    setAuthError('Sesión cerrada. Inicia sesión en RRHH y vuelve a seleccionar Postventa.');
  };

  if (authLoading) {
    return (
      <main id="main-content" tabIndex={-1} className="postventa-page">
        <ModuleHeader activeSection={null} />
        <p className="mx-auto max-w-xl px-6 py-12 text-center" role="status">Validando acceso…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main id="main-content" tabIndex={-1} className="postventa-page">
        <ModuleHeader activeSection={null} />
        <section className="mx-auto max-w-xl px-6 py-12 text-center" role="alert">
          <h1 className="mb-3 text-2xl font-bold">Acceso a Postventa</h1>
          <p>{authError ?? 'Tu sesión no está disponible. Inicia sesión en el portal de RRHH y vuelve a seleccionar Postventa.'}</p>
          <a className="case-link mt-4 inline-block" href={RRHH_PORTAL_URL}>
            Ir al portal de RRHH
          </a>
        </section>
      </main>
    );
  }

  const isModuleManager = user.roles.includes(UserRole.ModuleAdministrator);
  const isAnalyst = user.roles.includes(UserRole.Analyst);
  const canViewIndicators = true;
  const section = route.name === 'registration' ? 'registration'
    : route.name === 'indicators' ? 'indicators'
      : route.name === 'not-found' ? null : 'cases';
  return (
    <div className="app-shell">
      <ModuleHeader activeSection={section} canViewIndicators={canViewIndicators} />
      <div className="flex items-center justify-end gap-3 bg-[#16203a] px-[5vw] py-2 text-sm text-[#d8deea]">
        <span aria-label="Usuario autenticado">
          {user.name} · {user.roles.map(roleLabel).join(', ')}
        </span>
        <button
          type="button"
          className="rounded px-3 py-1.5 font-semibold underline hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8fb3f5]"
          onClick={logout}
        >
          Salir
        </button>
      </div>
      {authError && <p className="bg-red-50 px-[5vw] py-2 text-sm text-red-800" role="alert">{authError}</p>}
      {route.name === 'registration' && (
        <RegistrationForm onNavigateToCase={(id) => navigate(`#/casos/${id}`)} />
      )}
      {route.name === 'cases' && <CaseList />}
      {route.name === 'case' && (
        <CaseManagement key={route.id} caseId={route.id}
          canManage={isModuleManager || isAnalyst}
          canApprove={isModuleManager}
          canResolve={isModuleManager}
          canManageReturns={true}
          canManageRefunds={isModuleManager}
          canManageExchanges={isModuleManager}
          onBack={() => navigate('#/casos')} />
      )}
      {route.name === 'indicators' && (
        <Suspense fallback={
          <main id="main-content" tabIndex={-1} className="postventa-page">
            <p className="indicators-message" role="status">Cargando módulo de indicadores…</p>
          </main>
        }>
          <IndicadoresPostventa canView={canViewIndicators} />
        </Suspense>
      )}
      {route.name === 'not-found' && (
        <main id="main-content" tabIndex={-1} className="postventa-page">
          <div className="not-found-page">
            <h1>Página no encontrada</h1>
            <p>La dirección indicada no corresponde a ninguna sección ni caso válido.</p>
            <a href="#/casos" className="case-link">Ir a la lista de casos →</a>
          </div>
        </main>
      )}
    </div>
  );
}

export default App;
