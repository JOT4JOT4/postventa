# Módulo de gestión de reclamos — HU-04

## Archivos

| Archivo | Rol |
|---|---|
| `case.types.ts` | `CaseStatus`: enum de 5 estados. `STATUS_TRANSITIONS`: mapa de transiciones permitidas. `TERMINAL_STATUSES`: `Rechazado` y `Cerrado`. |
| `case-resolution.entity.ts` | Entidad TypeORM para `postventa_resolucion` (1:1 con `reclamo`). |
| `case-history.entity.ts` | Entidad TypeORM para `postventa_historial`; registra cada cambio de estado con fecha y, desde HU-15, `userId`/`userName` (`usuario_id`/`usuario_nombre`, opcionales). |
| `update-case-status.dto.ts` | DTO para `PATCH /:id/estado`: `status` (requerido), `description`, `reason` y `note` (opcionales, recortados; `note` obligatorio si se rechaza). |
| `resolve-case.dto.ts` | DTO para `POST /:id/resolucion`: `resolution` (1–4000 chars). |
| `cases.service.ts` | `findAll(filters)` (HU-12/HU-13), `findById`, `updateStatus`, `resolve`, `getHistory`. Opera sobre la tabla `reclamo` reutilizando `RequestEntity` sin duplicar la entidad. |
| `case-list-query.ts` | `CaseListFilters` (`id`, `type`, `status`, opcionales) y `CaseListQueryPipe` (HU-13): valida los query params del listado y responde 400 en español. |
| `cases.controller.ts` | `GET /postventa/solicitudes` (HU-12, filtros HU-13), `GET /postventa/solicitudes/:id`, `PATCH /postventa/solicitudes/:id/estado`, `POST /postventa/solicitudes/:id/resolucion`, `GET /postventa/solicitudes/:id/historial`. |
| `cases.module.ts` | Registra `RequestEntity`, `RequestRegistrationEntity`, `RequestItemEntity`, `CaseResolutionEntity` y `CaseHistoryEntity`. |

## Reglas de negocio aplicadas

- La actualización de estado valida el flujo definido en `case.types.ts`. Los estados `Rechazado` y `Cerrado` son terminales.
- Si solo se edita `description` o `reason` sin cambiar el estado, no se genera una entrada de historial.
- La resolución solo puede registrarse cuando el caso está en estado terminal (`Cerrado` o `Rechazado`) y una sola vez (409 si ya existe).
- HU-03 se cumple al seleccionar y guardar uno de los cuatro tipos durante el registro, y consultarlo posteriormente. Los criterios no exigen reclasificación.

## Consulta de casos — HU-12

`GET /postventa/solicitudes` no pagina. Sin parámetros responde 200 con un arreglo
(vacío si no hay casos) de `{ id, type, status, createdAt, purchaseId, customerId }`.
`findAll()` usa una sola consulta `reclamo LEFT JOIN postventa_registro`, ordenada por
`fecha_registro` descendente (sin fecha al final) e `id_reclamo` descendente.
`type` y `createdAt` son `null` cuando el caso no tiene fila en `postventa_registro`
(por ejemplo, filas de `reclamo` previas a Postventa); no se completan con valores
supuestos. Si la BD falla responde 503 con un mensaje genérico, sin detalles internos.
El detalle de cada caso se obtiene con el `GET /postventa/solicitudes/:id` existente.

## Búsqueda y filtros — HU-13

`GET /postventa/solicitudes` acepta tres query params opcionales, combinables entre sí:

| Parámetro | Valor | Efecto |
|---|---|---|
| `id` | Entero 1–2147483647 (mismas reglas que `PositiveIdPipe`) | Solo el caso con ese `id_reclamo`. |
| `type` | `Reclamo`, `Cambio`, `Devolución` o `Reembolso` (exacto) | Casos con ese tipo en `postventa_registro`; excluye los casos sin tipo registrado. |
| `status` | `Abierto`, `En revisión`, `Aprobado`, `Rechazado` o `Cerrado` (exacto) | Casos con ese estado actual en `reclamo`. |

Ejemplo: `GET /postventa/solicitudes?type=Cambio&status=En%20revisi%C3%B3n`. Los criterios se
combinan con AND y se aplican en la misma consulta SQL parametrizada, conservando el orden de HU-12.
Sin parámetros la respuesta es idéntica a HU-12. Una búsqueda sin coincidencias responde 200 con `[]`.

`CaseListQueryPipe` responde 400 con mensaje en español ante un parámetro desconocido
(`Parámetro de búsqueda no permitido. Usa solo id, type o status.`), un parámetro repetido,
un valor vacío, un ID inválido o un tipo/estado fuera del dominio, sin consultar la BD. Se usa
un pipe propio en lugar de un DTO para que el `ValidationPipe` global no responda en inglés.
Los permisos no cambian: los tres roles pueden consultar el listado, con o sin filtros.

## Historial con usuario — HU-15

Cada evento del historial guarda fecha (`fecha_cambio`, reloj de PostgreSQL) y el usuario
autenticado que lo produjo (`usuario_id` = claim `sub`, `usuario_nombre` = nombre de la sesión).

- Registro inicial: `RequestsController.create` pasa `request.user` a `RequestsService.create`.
- Cambio de estado: `CasesController.updateStatus` pasa `request.user` a `CasesService.updateStatus`
  y a `CaseWriter.updateStatus`, que lo inserta en la misma transacción del cambio.
- El usuario nunca se lee del cuerpo: los DTO no lo declaran y el `ValidationPipe` global
  (`forbidNonWhitelisted`) responde 400 si se envía `userId`, `userName` u otro campo ajeno.
- `GET /postventa/solicitudes/:id/historial` agrega `userId` y `userName` a cada evento; son
  `null` en registros anteriores a HU-15, que la interfaz muestra como "Usuario no registrado".
- El parámetro `user` es opcional en los servicios para mantener los usos internos y pruebas
  que invocan el servicio sin HTTP; en ese caso el evento queda sin usuario. Los controladores
  siempre lo entregan desde la sesión.

## Migración relacionada

`../database/migrations/1793000000000-AddCaseManagement.ts` agrega `descripcion` a `reclamo`, la restricción `CHECK` de estados, las tablas `postventa_resolucion` y `postventa_historial`, y el evento inicial del historial para cada reclamo existente.

## Separación de responsabilidades

- `cases.service.ts`: fachada inyectable que recibe `DataSource`; mantiene los métodos del controlador y delega lectura y escritura.
- `case-reader.ts`: `CaseReader.findAll(filters)` devuelve resúmenes, filtrados si se indican criterios; `findById(id)` devuelve detalle; `getHistory(id)` devuelve eventos cronológicos. Recibe `DataSource`, devuelve promesas y convierte fallos del motor en 503.
- `case-detail.ts`: `loadCaseDetail(manager, id)` reúne caso, tipo, productos y resolución. Recibe el administrador de la consulta o transacción; devuelve el detalle o lanza 404.
- `case-writer.ts`: `CaseWriter.updateStatus(id, dto, user?)` bloquea el caso con `FOR UPDATE`, valida el cambio y guarda estado e historial atómicamente; devuelve el detalle. `resolve(id, dto)` aplica el mismo bloqueo, conserva una única resolución y devuelve su fecha y texto; un duplicado recibe 409.
- `case-rules.ts`: `validateCaseUpdate(current, next, note)` valida terminalidad, transición y motivo obligatorio de rechazo; no devuelve datos, lanza 400 si incumple una regla.

La evaluación utiliza el cambio a `Aprobado` o `Rechazado` y el historial para persistir el resultado. En un rechazo, la nota contiene el motivo obligatorio. Los casos rechazados no pueden reabrirse ni aprobarse. Estos endpoints no ejecutan movimientos de inventario ni pagos.
Las ediciones de datos y la resolución también están protegidas por el bloqueo del caso. Una consulta fallida del historial devuelve 503 sin exponer SQL.

Para HU-18, `CaseWriter.updateStatus` y `resolve` registran los instantes con `clock_timestamp()` de PostgreSQL, después de bloquear el caso y dentro de la transacción existente. `resolve` recupera la resolución persistida y devuelve el contrato habitual. No se cambian transiciones ni condiciones de cierre. La fecha de término proviene del evento terminal; la fecha de registro de la resolución permanece separada. La fuente de consulta está documentada en `../database/KPI_SOURCE.md`.

El cierre llama a `verifyExchangeCompletion` dentro de `CaseWriter.updateStatus`, después de bloquear el caso y antes de persistir estado/historial. Los cambios de producto requieren registro único, evidencia de despacho del pedido correcto y confirmación explícita del contrato con Inventario. Un rechazo revierte la transacción.
