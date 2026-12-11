import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticatedUser, JwtClaims, UserRole } from './auth.types';

interface JwtHeader {
  alg?: unknown;
}

interface RrhhModuleUser {
  employeeId: number;
  name: string;
  roles: string[];
}

@Injectable()
export class AuthService {
  constructor(private readonly config: ConfigService) {}

  async authenticateToken(token: string): Promise<AuthenticatedUser> {
    const claims = this.validateToken(token);
    const employeeId = claims.employeeId as number;
    const username = claims.username as string;
    const currentUser = await this.getCurrentModuleUser(employeeId);
    if (currentUser.roles.length === 0) {
      throw new UnauthorizedException('El empleado no tiene acceso activo al módulo de Postventa.');
    }

    return {
      id: String(employeeId),
      employeeId,
      username,
      name: currentUser.name,
      roles: currentUser.roles,
      role: this.primaryRole(currentUser.roles),
    };
  }

  validateToken(token: string): JwtClaims {
    const secret = this.config.getOrThrow<string>('JWT_SECRET');
    if (Buffer.byteLength(secret, 'utf8') < 32) {
      throw new ServiceUnavailableException('La autenticación de Postventa no está configurada correctamente.');
    }

    const parts = token.split('.');
    if (parts.length !== 3 || parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) {
      throw new UnauthorizedException('La sesión no es válida.');
    }

    const [encodedHeader, encodedClaims, encodedSignature] = parts;
    const header = this.decodeJson<JwtHeader>(encodedHeader);
    const claims = this.decodeJson<JwtClaims>(encodedClaims);
    if (!header || header.alg !== 'HS256' || !claims) {
      throw new UnauthorizedException('La sesión no es válida.');
    }

    const receivedSignature = Buffer.from(encodedSignature, 'base64url');
    const expectedSignature = createHmac('sha256', secret)
      .update(`${encodedHeader}.${encodedClaims}`)
      .digest();
    if (
      receivedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(receivedSignature, expectedSignature)
    ) {
      throw new UnauthorizedException('La sesión no es válida.');
    }

    const now = Math.floor(Date.now() / 1000);
    if (
      typeof claims.sub !== 'number' ||
      !Number.isSafeInteger(claims.sub) ||
      claims.sub < 1 ||
      typeof claims.employeeId !== 'number' ||
      !Number.isSafeInteger(claims.employeeId) ||
      claims.employeeId < 1 ||
      claims.sub !== claims.employeeId ||
      typeof claims.username !== 'string' ||
      !claims.username.trim() ||
      claims.username.length > 255 ||
      claims.source !== 'db' ||
      typeof claims.iat !== 'number' ||
      !Number.isSafeInteger(claims.iat) ||
      claims.iat > now ||
      typeof claims.exp !== 'number' ||
      !Number.isSafeInteger(claims.exp) ||
      claims.exp <= now ||
      claims.exp <= claims.iat ||
      claims.exp - claims.iat > 8 * 60 * 60
    ) {
      throw new UnauthorizedException('La sesión no es válida o ha expirado.');
    }

    return claims;
  }

  private async getCurrentModuleUser(employeeId: number): Promise<{ name: string; roles: UserRole[] }> {
    const baseUrl = this.config.get<string>('RRHH_API_URL')?.replace(/\/+$/, '');
    const moduleApiKey = this.config.get<string>('RRHH_MODULE_API_KEY');
    if (!baseUrl || !moduleApiKey) {
      throw new ServiceUnavailableException('La validación de roles vigentes con RRHH no está configurada.');
    }

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/hr/modules/postventa/users`, {
        headers: {
          'X-Caller-Module': 'postventa',
          'X-Module-API-Key': moduleApiKey,
        },
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new ServiceUnavailableException('No fue posible validar el acceso vigente con RRHH.');
    }
    if (!response.ok) {
      throw new ServiceUnavailableException('RRHH no pudo validar el acceso vigente de Postventa.');
    }

    let users: unknown;
    try {
      users = await response.json();
    } catch {
      throw new ServiceUnavailableException('RRHH devolvió una respuesta inválida al validar Postventa.');
    }
    if (!Array.isArray(users)) {
      throw new ServiceUnavailableException('RRHH devolvió una respuesta inválida al validar Postventa.');
    }

    const currentUser = users.find((user: unknown): user is RrhhModuleUser =>
      typeof user === 'object'
      && user !== null
      && 'employeeId' in user
      && user.employeeId === employeeId
      && 'name' in user
      && typeof user.name === 'string'
      && 'roles' in user
      && Array.isArray(user.roles)
      && user.roles.every(role => typeof role === 'string'));
    if (!currentUser) {
      throw new UnauthorizedException('El empleado no tiene una cuenta activa ni roles vigentes en Postventa.');
    }

    return {
      name: currentUser.name,
      roles: Object.values(UserRole).filter(role => currentUser.roles.includes(role)),
    };
  }

  private primaryRole(roles: UserRole[]): UserRole {
    return [UserRole.ModuleAdministrator, UserRole.Analyst, UserRole.Assistant]
      .find(role => roles.includes(role))!;
  }

  private decodeJson<T>(segment: string): T | null {
    try {
      return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as T;
    } catch {
      return null;
    }
  }
}
