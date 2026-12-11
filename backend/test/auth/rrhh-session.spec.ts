import { createHmac } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../../src/auth/auth.service';
import { UserRole } from '../../src/auth/auth.types';

const secret = 'secreto-ficticio-de-pruebas-con-mas-de-32-bytes';
const service = new AuthService(new ConfigService({ SSO_JWT_SECRET: secret }));
function token(claims: Record<string, unknown>) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: 12, username: 'persona@ejemplo.test',
    exp: Math.floor(Date.now() / 1000) + 120, ...claims })).toString('base64url');
  return `${header}.${payload}.${createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url')}`;
}

describe('Identidad y roles emitidos por RRHH', () => {
  it.each([
    ['JEFE_POSTVENTA', UserRole.Coordinator],
    ['ANALISTA_POSTVENTA', UserRole.Operator],
    ['ASISTENTE_POSTVENTA', UserRole.Operator],
    ['Administrador', UserRole.Administrator],
  ])('normaliza el rol %s sin elevar permisos', (role, expected) => {
    expect(service.validateToken(token({ role })).user)
      .toEqual({ id: '12', name: 'persona@ejemplo.test', role: expected });
  });
  it('reconoce un rol secundario del módulo y prioriza la jefatura', () => {
    expect(service.validateToken(token({ role: 'JEFE_COMPRAS',
      roles: ['JEFE_COMPRAS', 'ASISTENTE_POSTVENTA', 'JEFE_POSTVENTA'] })).user.role)
      .toBe(UserRole.Coordinator);
  });
  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, null, {}, ''])('rechaza identidad inválida %j', sub => {
    expect(() => service.validateToken(token({ sub, role: 'Administrador' }))).toThrow();
  });
  it.each(['JEFE_COMPRAS', 'toString', '__proto__'])('rechaza roles ajenos %s', role => {
    expect(() => service.validateToken(token({ role }))).toThrow();
  });
  it('rechaza un arreglo de roles malformado', () => {
    expect(() => service.validateToken(token({ role: 'Administrador', roles: [{}] }))).toThrow();
  });
  it('mantiene la verificación criptográfica', () => {
    const forged = token({ role: 'Administrador' }).split('.');
    forged[1] = Buffer.from(JSON.stringify({ sub: 12, role: 'Administrador', exp: 9999999999 })).toString('base64url');
    expect(() => service.validateToken(forged.join('.'))).toThrow();
  });
});
