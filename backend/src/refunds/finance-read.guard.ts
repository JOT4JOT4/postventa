import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { AuthService } from '../auth/auth.service';
import { FinanceCallbackGuard } from './finance-callback.guard';

@Injectable()
export class FinanceReadGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (request.header('FINANCE_CALLBACK_TOKEN') !== undefined
      || request.header('x-finance-callback-token') !== undefined) {
      return new FinanceCallbackGuard().canActivate(context);
    }
    return new AuthGuard(this.auth).canActivate(context);
  }
}
