# Backend de Postventa

Aplicación NestJS con SSO de RRHH, roles vigentes de Postventa, registro y clasificación, consulta de casos, evaluación por estados, historial y resolución. Registra cambios de producto, devoluciones y solicitudes de reembolso. Consulta Inventario e intercambia eventos y resultados con Finanzas.

## Organización y archivos

- `src/`: arranque y módulos `requests`, `cases`, `database`, cada uno con documentación de funciones y conexiones.
- `test/`: pruebas HTTP, de reglas, PostgreSQL, migraciones y configuración; documentación por carpeta.
- `database/demo/`: semilla ficticia del alcance local; no sustituye datos del ERP.
- `package.json` y `package-lock.json`: dependencias y comandos reproducibles.
- `Dockerfile`: target `app` para el servidor compilado y `test` para ejecutar Jest con PostgreSQL aislado.
- `.dockerignore`: excluye entornos privados, dependencias y compilados del contexto.
- `.env.example`: variables de conexión local y origen del frontend. No contiene una contraseña funcional.
- `tsconfig.json` / `tsconfig.build.json`: TypeScript estricto y exclusión de tests del build.
- `.eslintrc.js`: análisis estático; `jest.config.js`: transformación y descubrimiento de tests.

## Arranque

Para el Compose central, sigue el README de raíz y prepara el esquema compartido con la [guía de Neon](src/database/README.md#neon). El servicio inicia el servidor compilado con los datos del ERP.

Fuera de Docker: instalar con `npm ci`, completar `.env`, preparar una base local con los antecedentes ficticios y ejecutar `npm run migration:run` antes de `npm run start:dev`. El procedimiento detallado está en la raíz; la base de Docker no publica puerto.

Servidor y migraciones comparten `src/database/database-options.ts`. Requiere `DATABASE_HOST`, `DATABASE_NAME`, `DATABASE_USER` y `DATABASE_PASSWORD`; puerto 5432 por defecto. `DATABASE_SSL=false` para desarrollo local; si se activa SSL, se verifica el certificado. Los errores de configuración no muestran valores privados.

El callback de Finanzas requiere `FINANCE_CALLBACK_TOKEN`. Reemplaza el valor de ejemplo por un secreto aleatorio largo en `.env` y configúralo también del lado de Finanzas; no compartas ni versionas el valor real.

El modelo usa `reclamo`, `registro`, `registro_producto`, `historial` y `resolucion`. `DATABASE_SCHEMA` configura el esquema de Postventa y `INVENTORY_SCHEMA` las lecturas de Inventario. Para la publicación de reembolsos, consulta las variables de la [guía de Finanzas](src/refunds/README.md#acceso-entre-servicios).

## Verificación

Desde la raíz: `npm run test:docker:backend`; al terminar, `npm run test:docker:down`.
Fuera de Docker: `npm run build`, `npm run lint:check`, `npm test -- --runInBand`, con `POSTVENTA_TEST_DATABASE_URL` hacia una base local exclusiva terminada en `_test` para incluir persistencia. Sin ella se omiten esas suites.

`npm run lint` del backend conserva corrección automática; `lint:check` no modifica archivos. El comando de lint de la raíz utiliza la variante de comprobación.

Para el contrato de SSO, los secretos requeridos y los permisos por rol, consulta «SSO de RRHH y roles» en este documento y la sección de inicio de sesión unificado del README raíz.

## Power BI Embedded

`src/powerbi/` expone `GET /powerbi/postventa/embed-config` a los roles activos del módulo. El modo App owns data usa credenciales de service principal configuradas en `POWERBI_TENANT_ID`, `POWERBI_CLIENT_ID`, `POWERBI_CLIENT_SECRET`, `POWERBI_WORKSPACE_ID` y `POWERBI_REPORT_ID`. El backend entrega al frontend únicamente el embed token de visualización y sus metadatos; nunca devuelve el client secret ni el access token de Microsoft Entra.

## SSO de RRHH y roles

El portal redirige a Postventa con `#token=<JWT>`. La API recibe `Authorization: Bearer <JWT>` emitido por RRHH. Valida HS256 con `JWT_SECRET`, `sub === employeeId`, `source === "db"`, `iat` y `exp`; la aplicación no autoriza según roles declarados por el token. `AuthGuard` consulta en cada solicitud `GET {RRHH_API_URL}/hr/modules/postventa/users` con `X-Caller-Module: postventa` y `X-Module-API-Key: {RRHH_MODULE_API_KEY}` para comprobar que la cuenta y el empleado continúan activos y cargar roles vigentes. RRHH requiere la misma clave privada en `MODULE_API_KEYS.postventa`. Ante indisponibilidad de RRHH, el acceso falla cerrado.

Roles: `JEFE_POSTVENTA`, `ANALISTA_POSTVENTA`, `ASISTENTE_POSTVENTA`. Jefatura aprueba/rechaza/cierra, registra resoluciones, reembolsos y cambios de producto; Analista puede derivar casos a revisión; los tres roles pueden consultar, registrar solicitudes, capturar devoluciones y leer indicadores.

La construcción predeterminada del Dockerfile termina en el target `app`. El target `test` se selecciona explícitamente desde `compose.test.yaml`; construir la aplicación directamente no ejecuta las pruebas en lugar del servicio.
