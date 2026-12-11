# Identidad y permisos

Esta carpeta valida la sesión firmada del ERP y aplica los permisos de Postventa. Se conecta con los controladores mediante `AuthGuard` y `RolesGuard`; la identidad validada se utiliza también para el historial de casos.

| Archivo | Responsabilidad, entradas y resultado |
|---|---|
| `auth.service.ts` | `AuthService.validateToken(token)` verifica firma HS256, expiración, fecha de activación y emisor/audiencia configurados. Devuelve `AuthSession` o un error 401. Depende de `SSO_JWT_SECRET` y `session-claims.ts`. No consulta ni modifica RRHH. |
| `session-claims.ts` | `sessionIdentity(sub)` acepta un entero positivo seguro o el identificador textual existente y devuelve texto. `sessionRole(claims)` normaliza roles firmados del módulo, incluyendo roles secundarios; rechaza roles ajenos. `sessionName(claims,id)` elige nombre o usuario. No admite identidad ni privilegios desde formularios. |
| `auth.types.ts` | Tipos `AuthenticatedUser`, `AuthSession` y roles internos existentes. |
| `auth.controller.ts` | Intercambia el token por la cookie HTTP-only de sesión, consulta al usuario y cierra la sesión. No crea cuentas. |
| `auth.guard.ts` | Lee la cookie y valida la sesión antes de asignar `request.user`. |
| `roles.decorator.ts`, `roles.guard.ts` | Declaran y verifican los roles autorizados de cada endpoint; responden 403 ante permisos insuficientes. |
| `create-session.dto.ts` | Valida el token de entrada del intercambio de sesión. |
| `auth.module.ts` | Registra y exporta los servicios y guardas para el backend. |

## Correspondencia con RRHH

`Administrador` conserva el acceso administrativo. `JEFE_POSTVENTA` se normaliza como `Coordinador`; `ANALISTA_POSTVENTA` y `ASISTENTE_POSTVENTA`, como `Operador`. Así conservan las consultas y operaciones básicas ya autorizadas al operador, sin conceder aprobación, cierre ni registro de tratamientos reservados a la jefatura. La correspondencia sigue el documento de roles generales: analistas y asistentes no realizan aprobaciones finales.

Cuando existen varios roles firmados se elige el mayor permiso aplicable a Postventa. Un rol exclusivo de otro módulo no habilita el acceso. Se conserva compatibilidad con los tres roles internos existentes. El ID numérico emitido por RRHH se representa como texto sin cambiar su valor; sirve para el historial.

El secreto, algoritmo y, si se utilizan, emisor y audiencia deben coincidir con el emisor autorizado. La verificación local no acredita configuración del login real, revocación inmediata ni despliegue del ERP. No guardar secretos en Git.
