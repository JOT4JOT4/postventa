export enum UserRole {
  ModuleAdministrator = 'JEFE_POSTVENTA',
  Analyst = 'ANALISTA_POSTVENTA',
  Assistant = 'ASISTENTE_POSTVENTA',
}

export const ALL_USER_ROLES = Object.values(UserRole);
export const MANAGER_ROLES = [UserRole.ModuleAdministrator];
export const OPERATIONAL_ROLES = [UserRole.ModuleAdministrator, UserRole.Analyst];

export interface AuthenticatedUser {
  id: string;
  employeeId: number;
  name: string;
  username: string;
  roles: UserRole[];
  role: UserRole;
}

export interface JwtClaims {
  sub?: unknown;
  employeeId?: unknown;
  username?: unknown;
  role?: unknown;
  roles?: unknown;
  source?: unknown;
  iat?: unknown;
  exp?: unknown;
}
