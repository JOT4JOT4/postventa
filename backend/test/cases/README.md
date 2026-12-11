# Pruebas de casos

Todas usan `CasesController` o `CasesService`; los datos son ficticios.

- `cases.http.spec.ts`: contratos de detalle, historial y resolución; verifica 404, texto obligatorio y duplicado 409.
- `case-status.http.spec.ts`: validación HTTP de estados, longitudes, valores nulos, motivo obligatorio al rechazar y errores seguros 400/503.
- `cases.database.spec.ts`: persistencia real de descripción, estados, historial cronológico y resolución única.
- `case-concurrency.database.spec.ts`: aprobación/rechazo persistidos, terminalidad y bloqueo de operaciones concurrentes con PostgreSQL. Comprueba que no se reabra un rechazado y que resoluciones simultáneas devuelvan un éxito y un 409.
- `case-errors.spec.ts`: fallo asíncrono al consultar historial convertido en 503 sin revelar información SQL.
- `case-list.http.spec.ts`: listado, lista vacía y error seguro de lectura.
- `case-list.database.spec.ts`: listado y detalle HTTP contra PostgreSQL, orden y valores ausentes.
- `case-search.http.spec.ts` (HU-13): criterios válidos y combinados entregados al servicio, sin parámetros igual que HU-12, 400 en español sin consultar la BD (ID, tipo, estado, vacíos, repetidos, desconocidos) y acceso de Asistente.
- `case-history-user.http.spec.ts` (HU-15): el controlador entrega `request.user` al cambiar estado y al registrar; rechaza con 400 campos de usuario en el cuerpo sin invocar el servicio; el historial expone `userId`/`userName`.
- `case-history-user.database.spec.ts` (HU-15): flujo HTTP real con dos sesiones ficticias (Asistente registra, Jefatura cambia estados); cada evento guarda fecha y usuario, los registros anteriores quedan con `null`, y la migración crea/elimina columnas `varchar(255)` opcionales.
- `case-search.database.spec.ts` (HU-13): búsqueda por ID, filtros por tipo y estado, combinaciones con y sin coincidencias, exclusión de casos sin tipo, cambios de estado reflejados y 400 con PostgreSQL real.

Ejecutar `npm test -- --runInBand test/cases` desde backend. Las suites PostgreSQL requieren `POSTVENTA_TEST_DATABASE_URL` apuntando a una base exclusiva terminada en `_test`; crean y eliminan solo sus esquemas temporales. Sin esa variable se omiten y no prueban persistencia.

- `case-flow.database.spec.ts`: flujo HTTP real para cada uno de los cuatro tipos, registro, consulta, rechazo inválido, evaluación, historial y resolución única con PostgreSQL.

- `case-identifiers.http.spec.ts`: prueba detalle, historial, actualización y resolución con IDs negativos, cero, fracciones, texto, valores fuera de INT y límites válidos. Comprueba respuesta 400 sin invocar persistencia y conversión a número para entradas válidas. Usa el controlador y pipe reales con un doble de `CasesService`.

La fixture de `case-history-user.database.spec.ts` utiliza `AuthenticatedUser` completo, incluidos los roles canónicos vigentes, para verificar el historial con el acceso Bearer actual.

La prueba de reversión de HU-15 en `case-history-user.database.spec.ts` usa un
esquema temporal con migraciones hasta `1797100000000`, para comprobar la
eliminación de columnas antes de que la vista KPI se vuelva a crear.
