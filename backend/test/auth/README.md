# Pruebas de identidad

Esta carpeta verifica la autenticación y la autorización de los controladores de Postventa.

- `auth.http.spec.ts`: crea una aplicación HTTP de pruebas y verifica intercambio de sesión, consultas y restricciones por rol. Usa firma y datos ficticios; no contacta RRHH.
- `authenticated-test-session.ts`: `authenticatedTestProviders` e `installAuthenticatedTestSession(app)` proporcionan una identidad administrativa explícita a las suites cuyo alcance es otro proceso. No deben confundirse con una integración real de login.
- `rrhh-session.spec.ts`: firma tokens ficticios con ID numérico, rol principal y roles secundarios; comprueba normalización, rechazo de identidades inválidas, roles ajenos y firmas alteradas.

Ejecutar con `npm test -- --runInBand test/auth` desde backend o mediante el servicio Docker de pruebas. Las conexiones reales y el acuerdo de secretos se validan por separado.
