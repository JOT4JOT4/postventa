export const UserRole = {
  ModuleAdministrator: 'JEFE_POSTVENTA',
  Analyst: 'ANALISTA_POSTVENTA',
  Assistant: 'ASISTENTE_POSTVENTA',
} as const;
export type UserRole = typeof UserRole[keyof typeof UserRole];

export function roleLabel(role: UserRole): string {
  switch (role) {
    case UserRole.ModuleAdministrator: return 'Jefe(a) / Administrador(a) de Postventa';
    case UserRole.Analyst: return 'Analista de Postventa';
    case UserRole.Assistant: return 'Asistente de Postventa';
  }
}

export interface AuthenticatedUser {
  id: string;
  employeeId: number;
  username: string;
  name: string;
  role: UserRole;
  roles: UserRole[];
}

const TOKEN_KEY = 'rrhh_access_token';
const apiUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
export const RRHH_PORTAL_URL = import.meta.env.VITE_RRHH_PORTAL_URL ?? 'http://localhost:8081';

export function captureLaunchToken(): boolean {
  if (!window.location.hash.startsWith('#token=')) return false;
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  const token = fragment.get('token');
  if (!token) return false;

  window.sessionStorage.setItem(TOKEN_KEY, token);
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
  return true;
}

export function getAccessToken(): string | null {
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function authHeaders(): Headers {
  const headers = new Headers();
  const token = getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return headers;
}

function expireSession(): void {
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event('postventa:unauthorized'));
}

export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(input, { ...init, headers });
  if (response.status === 401) expireSession();
  return response;
}

async function validateSession(): Promise<AuthenticatedUser> {
  let response: Response;
  try {
    response = await authFetch(`${apiUrl}/auth/me`);
  } catch {
    throw new Error('No se pudo conectar con el servidor de Postventa.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { message?: string | string[] };
    throw new Error(Array.isArray(body.message) ? body.message.join(' ') :
      body.message ?? 'La sesión no es válida o expiró.');
  }
  return response.json() as Promise<AuthenticatedUser>;
}

export async function initializeSession(): Promise<AuthenticatedUser> {
  captureLaunchToken();
  if (!getAccessToken()) {
    throw new Error('Inicia sesión en el portal de RRHH y vuelve a seleccionar Postventa.');
  }
  return validateSession();
}

export function closeSession(): void {
  expireSession();
}
