# Solicitudes de reembolso — HU-10

Esta carpeta registra y consulta un reembolso asociado a un caso aprobado. Publica la solicitud a Finanzas y recibe su decisión. La ejecución del pago corresponde a Finanzas.

## Archivos y conexiones

| Archivo | Responsabilidad, entradas y salidas |
|---|---|
| `create-refund.dto.ts` | `CreateRefundDto` acepta únicamente `amount` como texto con un entero positivo en CLP que cumple `^[1-9]\d{0,12}$`. Recorta espacios y rechaza campos ajenos. |
| `refund.entity.ts` | `RefundEntity` mapea `reembolso`: ID generado, caso único, monto NUMERIC(15,2) representado como string, estado, referencia y detalle financiero, y fecha. Relación con `RequestEntity` mediante FK restrictiva. |
| `refund-reader.ts` | `RefundSummary` define el resultado de consulta por caso. `readRefunds(manager, caseId)` retorna una lista de solicitudes con compra y cliente derivados del caso. `readRefundById(manager, refundId)` obtiene los datos de una solicitud y consulta la venta y el pedido en `erp_compra`. |
| `finance-refund-notification.dto.ts` | Valida la decisión final de Finanzas (`aprobado` o `rechazado`), la referencia de su operación y un detalle opcional. |
| `finance-callback.guard.ts` | Protege la notificación con el header `x-finance-callback-token`, comparado con `FINANCE_CALLBACK_TOKEN`. Si no se configura el token, responde 503 y no acepta notificaciones. |
| `refunds.service.ts` | `RefundsService.create(caseId, dto)` bloquea el caso en una transacción, comprueba aprobación y ausencia de reembolso, persiste y publica el evento después de confirmar la transacción. `resendToFinance(caseId)` publica de nuevo si el reembolso sigue Pendiente. `receiveFinanceNotification` persiste el resultado bajo bloqueo; reintentos idénticos son idempotentes y resultados distintos responden 409. |
| `finance-refund.publisher.ts` | `publish(refund)` publica el evento y devuelve el resultado del envío. `buildRefundEvent(refund)` construye el sobre con fecha de solicitud, ID y monto entero. `refundEventId(refundId)` genera un UUID estable por reembolso. |
| `refunds.controller.ts` | Expone consultas por caso e ID, POST de registro y reenvío, y callback autenticado de Finanzas; reutiliza `PositiveIdPipe`. |
| `refunds.module.ts` | Registra controlador, servicio, entidades, publicador y guard; lo importa `AppModule`. |

## API

- `POST /postventa/solicitudes/:id/reembolsos`: `{"amount":"1500"}`. Solo `JEFE_POSTVENTA`. Responde 201 con la solicitud y `envioFinanzas`.
- `POST /postventa/solicitudes/:id/reembolsos/enviar-finanzas` devuelve 200 con la solicitud y `envioFinanzas` si sigue Pendiente. Solo `JEFE_POSTVENTA`.
- `GET /postventa/solicitudes/:id/reembolsos`: requiere un rol vigente de Postventa y responde 200 con `[]` o `[RefundSummary]`. Permite consultar también cuando el caso posteriormente se cierra.
- `GET /api/postventa/reembolsos/:id_reembolso`: permite consulta sin credenciales y devuelve `id`, `id_venta`, `id_pedido`, `monto`, `estado`, `motivo` y `fecha_solicitud`. `id_venta` e `id_pedido` provienen de `erp_compra`; `motivo` procede del caso.
- `POST /api/postventa/reembolsos/:id_reembolso/notificacion-finanzas`: Finanzas envía `{"estado":"aprobado","id_operacion_finanzas":"FIN-12345","detalle":"Solicitud aprobada"}` o `estado:"rechazado"`. Requiere el encabezado `FINANCE_CALLBACK_TOKEN` (también acepta `x-finance-callback-token`); responde 200 con el ID, estado persistido y referencia financiera.
- 400: monto/ID inválido, campos no admitidos o caso no aprobado.
- 401: token ausente o incorrecto. 404: caso o reembolso inexistente. 409: ya hay una solicitud para ese caso o Finanzas ya informó un resultado al intentar reenviar o cambiar la decisión. 503: persistencia no disponible o token del callback sin configurar.

El navegador no proporciona cliente, venta, estado ni ID de reembolso. La API de registro recibe el monto como texto y el evento lo envía como un número entero.
El GET por ID devuelve el estado persistido de la solicitud. El esquema actual no almacena `habilitada`, `id_pago` ni moneda, por lo que esos campos de la propuesta no se incluyen en la respuesta. El callback cambia `Pendiente` a `Aprobado` o `Rechazado`; estos estados representan la decisión final informada por Finanzas, no la confirmación de un desembolso. Reintentos idénticos responden con el resultado ya guardado.

## Reglas y límites

- Se aplica cero o un reembolso por caso, conforme a la cardinalidad del modelo ER. El bloqueo del caso y la restricción UNIQUE evitan duplicados simultáneos.
- El caso debe estar en Aprobado al registrar. El registro no lo cierra y no requiere una devolución previa ni un tipo de caso específico, porque HU-10 no establece esas condiciones.
- El estado inicial es Pendiente. La decisión final informada por Finanzas se almacena como `Aprobado` o `Rechazado`; el callback no inicia ni ejecuta pagos.
- Se conserva `monto_reembolsado` como nombre del modelo ER; en esta historia contiene el importe solicitado, todavía sin desembolso.

Las migraciones `1794652800000-CreateRefundRequests.ts` y `1797000000000-EnableFinanceRefundResults.ts` crean y extienden únicamente la tabla propia. No cambian tablas externas ni reescriben migraciones anteriores. En Neon, `03_integracion_postventa.sql` prepara la tabla con la estructura del backend.

## Acceso entre servicios

`FinanceRefundPublisher` envía `postventa/reembolso.solicitado` v1 por POST a
`FINANCE_EVENTS_URL` (`/api/finanzas/integracion/eventos`) con `X-Api-Key` igual a
`FINANCE_API_KEY`. Configura la misma clave en Finanzas como `ERP_API_KEY_POSTVENTA`.
El Compose central usa `POSTVENTA_FINANCE_API_KEY` para inyectarla. La plantilla
`backend/.env.example` documenta también `FINANCE_TIMEOUT_MS` (5000 ms por defecto).

El evento conserva el mismo `id_evento` al reenviarlo. `envioFinanzas` es `enviado`
si Finanzas responde 200 o 201, `pendiente` si falla el envío y `no_configurado`
si falta URL o clave. El resultado del envío se devuelve en la respuesta. La
solicitud se guarda antes de publicar y permanece registrada si el envío falla.

El puente HTTP de Finanzas usa
`INTEGRATION_REEMBOLSO_URL=http://postventa-api:3000/api/postventa/reembolsos`
y agrega el ID al consultar. El callback autentica el encabezado contra la variable
privada `FINANCE_CALLBACK_TOKEN` con comparación en tiempo constante.
