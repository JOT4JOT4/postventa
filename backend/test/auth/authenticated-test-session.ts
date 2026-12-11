import { INestApplication } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { AuthService } from '../../src/auth/auth.service';
import { UserRole } from '../../src/auth/auth.types';

export const authenticatedTestProviders = [
  {
    provide: AuthService,
    useValue: {
      authenticateToken: () => ({
        id: '1',
        employeeId: 1,
        username: 'admin',
        name: 'Jefatura de prueba',
        roles: [UserRole.ModuleAdministrator],
        role: UserRole.ModuleAdministrator,
      }),
    },
  },
];

export function installAuthenticatedTestSession(app: INestApplication): void {
  app.use((request: Request, _response: Response, next: NextFunction) => {
    request.headers.authorization ??= 'Bearer test-admin-session';
    next();
  });
}
