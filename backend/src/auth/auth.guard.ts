import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { AuthenticatedUser } from './auth.types';

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.readBearerToken(request.headers.authorization);
    if (!token) {
      throw new UnauthorizedException('Inicia sesión desde el portal de RRHH para acceder a Postventa.');
    }
    request.user = await this.auth.authenticateToken(token);
    return true;
  }

  private readBearerToken(header?: string): string | null {
    const match = /^Bearer ([A-Za-z0-9._~-]+)$/.exec(header ?? '');
    return match?.[1] ?? null;
  }
}
