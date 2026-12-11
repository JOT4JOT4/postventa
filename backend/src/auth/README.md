# Identidad vigente de RRHH

Esta carpeta autentica el acceso Bearer del portal y aplica los roles canónicos de Postventa. Las correcciones de integración conservan este flujo de la versión actual.

- `auth.service.ts`: `authenticateToken(token)` verifica firma y claims mediante `validateToken`, consulta RRHH con la clave privada de módulo y devuelve la identidad con roles vigentes. No confía en los roles obsoletos del JWT.
- `auth.guard.ts`: extrae Authorization Bearer y asigna `request.user` solo después de autenticar; devuelve `Promise<boolean>`.
- `auth.types.ts`: contratos de identidad y JWT; define JEFE_POSTVENTA, ANALISTA_POSTVENTA y ASISTENTE_POSTVENTA, y los conjuntos de permisos operativos y de jefatura.
- `roles.guard.ts`, `roles.decorator.ts`: verifican los permisos de los controladores a partir de los roles vigentes.
- `auth.controller.ts`: GET `/auth/me` devuelve la identidad autenticada; no utiliza la cookie anterior.
- `auth.module.ts`: registra y exporta los servicios y guardas.
- `create-session.dto.ts`: DTO conservado de la versión anterior; no se utiliza para crear sesiones por cookie en el flujo actual.

Configurar JWT_SECRET, RRHH_API_URL y RRHH_MODULE_API_KEY fuera del repositorio. Las pruebas aisladas no sustituyen la configuración y comprobación del portal real.
