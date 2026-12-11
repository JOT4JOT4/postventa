# Pruebas de solicitudes de reembolso — HU-10

La carpeta verifica exclusivamente el registro y consulta de reembolsos de Postventa con datos ficticios.

- `refunds.http.spec.ts`: usa `RefundsController`, el pipe y DTO reales con un doble de servicio. Comprueba registro, consulta y callback de Finanzas autenticado, validación de resultado, IDs y respuestas 400/401/404/409.
- `refunds.database.spec.ts`: usa `RefundsService` y PostgreSQL real aislado. Verifica aprobación, referencias derivadas, monto exacto, estados finales informados por Finanzas, reintentos idempotentes, fecha, consulta tras cierre, FK, unicidad, concurrencia, rollback y migraciones.
- `refunds.integration.spec.ts`: crea un caso mediante el servicio de registro, lo evalúa y consume GET/POST de reembolsos por HTTP con persistencia real. Comprueba aprobación previa, referencias y ausencia de cambios en estado/historial del caso por registrar el reembolso.
- `refunds-errors.spec.ts`: comprueba que errores privados de conexión/transacción devuelvan 503 y no se presenten como éxito o lista vacía.

Ejecutar desde backend `npm test -- --runInBand test/refunds`. Para persistencia, usar `POSTVENTA_TEST_DATABASE_URL` hacia la base exclusiva local terminada en `_test`; sin ella esas suites se omiten. Desde la raíz se recomienda `npm run test:docker:backend` y al finalizar `npm run test:docker:down`.

El fixture compartido de `test/requests/database-fixture.ts` registra la entidad y la migración nuevas dentro del esquema temporal de cada suite. No se usan servicios de Finanzas ni bases del curso.

`finance-access.http.spec.ts` verifica el GET sin credenciales y el callback con el encabezado de Finanzas, token incorrecto o configuración ausente. Utiliza credenciales ficticias y no contacta el módulo externo.

`finance-refund.publisher.spec.ts` comprueba el sobre v1, el UUID estable, la validación del monto entero, la cabecera `X-Api-Key` y los resultados del envío con HTTP simulado.
