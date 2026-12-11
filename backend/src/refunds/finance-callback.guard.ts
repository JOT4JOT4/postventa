import { timingSafeEqual } from 'node:crypto';
import {
  CanActivate, ExecutionContext, Injectable, ServiceUnavailableException, UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';

@Injectable()
export class FinanceCallbackGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expectedToken = process.env.FINANCE_CALLBACK_TOKEN;
    if (!expectedToken) {
      throw new ServiceUnavailableException('La recepción de notificaciones de Finanzas no está configurada.');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const suppliedToken = request.header('FINANCE_CALLBACK_TOKEN')
      ?? request.header('x-finance-callback-token');
    if (!suppliedToken) throw new UnauthorizedException();

    const expected = Buffer.from(expectedToken);
    const supplied = Buffer.from(suppliedToken);
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
      throw new UnauthorizedException();
    }
    return true;
  }
}
