import { UnauthorizedException } from '@nestjs/common';
import { UserRole } from './auth.types';

export interface SessionClaims {
  sub?: unknown;
  name?: unknown;
  username?: unknown;
  preferred_username?: unknown;
  role?: unknown;
  roles?: unknown;
  exp?: unknown;
  nbf?: unknown;
  iss?: unknown;
  aud?: unknown;
}

const ROLE_MAP: Record<string, UserRole> = {
  Administrador: UserRole.Administrator,
  Coordinador: UserRole.Coordinator,
  Operador: UserRole.Operator,
  JEFE_POSTVENTA: UserRole.Coordinator,
  ANALISTA_POSTVENTA: UserRole.Operator,
  ASISTENTE_POSTVENTA: UserRole.Operator,
};

export function sessionIdentity(subject: unknown): string {
  if (typeof subject === 'number' && Number.isSafeInteger(subject) && subject > 0) {
    return String(subject);
  }
  if (typeof subject === 'string' && subject.trim() && subject.length <= 255) return subject;
  throw new UnauthorizedException('La identidad de la sesión no es válida.');
}

export function sessionRole(claims: SessionClaims): UserRole {
  if (claims.roles !== undefined && (!Array.isArray(claims.roles)
    || claims.roles.some(role => typeof role !== 'string'))) {
    throw new UnauthorizedException('Los roles de la sesión no son válidos.');
  }
  const supplied = [...(Array.isArray(claims.roles) ? claims.roles : []), claims.role];
  const roles = supplied.filter((role): role is string => typeof role === 'string')
    .filter(role => Object.prototype.hasOwnProperty.call(ROLE_MAP, role)).map(role => ROLE_MAP[role]);
  const role = Object.values(UserRole).find(candidate => roles.includes(candidate));
  if (!role) throw new UnauthorizedException('La sesión no tiene acceso a Postventa.');
  return role;
}

export function sessionName(claims: SessionClaims, id: string): string {
  const name = [claims.name, claims.preferred_username, claims.username]
    .find(value => typeof value === 'string' && value.trim());
  return typeof name === 'string' ? name.slice(0, 255) : id;
}
