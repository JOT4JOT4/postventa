# Solicitudes de reembolso — HU-10

Esta carpeta registra y consulta un reembolso asociado a un caso aprobado. No ejecuta pagos ni modifica Ventas, Finanzas, Inventario o los estados del caso.

## Archivos y conexiones

| Archivo | Responsabilidad, entradas y salidas |
|---|---|
| `create-refund.dto.ts` | `CreateRefundDto` acepta únicamente `amount` como texto decimal positivo, sin separador de miles, con hasta trece enteros y dos decimales. Recorta espacios y rechaza campos ajenos. |
| `refund.entity.ts` | `RefundEntity` mapea `reembolso`: ID generado, caso único, monto NUMERIC(15,2) representado como string, estado, referencia y detalle financiero, y fecha. Relación con `RequestEntity` mediante FK restrictiva. |
| `refund-reader.ts` | `RefundSummary` define el resultado de consulta por caso. `readRefunds(manager, caseId)` retorna una lista de solicitudes con compra y cliente derivados del caso. `readRefundById(manager, refundId)` obtiene los datos de una solicitud y relaciona venta con pedido. |
| `finance-refund-notification.dto.ts` | Valida la decisión final de Finanzas (`aprobado` o `rechazado`), la referencia de su operación y un detalle opcional. |
| `finance-callback.guard.ts` | Protege la notificación con el header `x-finance-callback-token`, comparado con `FINANCE_CALLBACK_TOKEN`. Si no se configura el token, responde 503 y no acepta notificaciones. |
| `refunds.service.ts` | `RefundsService.create(caseId, dto)` bloquea el caso en una transacción, comprueba aprobación y ausencia de reembolso, persiste y devuelve lo guardado. `receiveFinanceNotification` persiste el resultado bajo bloqueo; reintentos idénticos son idempotentes y resultados distintos responden 409. |
| `refunds.controller.ts` | Expone consultas por caso e ID, POST de registro y callback autenticado de Finanzas; reutiliza `PositiveIdPipe`. |
| `refunds.module.ts` | Registra controlador, servicio, entidades y guard; lo importa `AppModule`. |

## API

- `POST /postventa/solicitudes/:id/reembolsos`: `{"amount":"1500.25"}`; responde 201 con la solicitud guardada.
- `GET /postventa/solicitudes/:id/reembolsos`: responde 200 con `[]` o `[RefundSummary]`. Permite consultar también cuando el caso posteriormente se cierra.
- `GET /api/postventa/reembolsos/:id_reembolso`: responde un reembolso con `id`, `id_venta`, `id_pedido`, `monto`, `estado`, `motivo` y `fecha_solicitud`. `id_pedido` se deriva de la venta; `motivo` procede del caso.
- `POST /api/postventa/reembolsos/:id_reembolso/notificacion-finanzas`: Finanzas envía `{"estado":"aprobado","id_operacion_finanzas":"FIN-12345","detalle":"Solicitud aprobada"}` o `estado:"rechazado"`. Requiere el header `x-finance-callback-token`; responde 200 con el ID, estado persistido y referencia financiera.
- 400: monto/ID inválido, campos no admitidos o caso no aprobado.
- 401: token ausente o incorrecto. 404: caso o reembolso inexistente. 409: ya hay una solicitud para ese caso o se intenta reemplazar un resultado financiero distinto. 503: persistencia no disponible o token del callback sin configurar.

El navegador no proporciona cliente, venta, estado ni ID de reembolso. El monto se transmite como texto para mantener precisión decimal; no se realizan cálculos monetarios con flotantes.
El GET por ID devuelve el estado persistido de la solicitud. El esquema actual no almacena `habilitada`, `id_pago` ni moneda, por lo que esos campos de la propuesta no se incluyen en la respuesta. El callback cambia `Pendiente` a `Aprobado` o `Rechazado`; estos estados representan la decisión final informada por Finanzas, no la confirmación de un desembolso. Reintentos idénticos responden con el resultado ya guardado.

## Reglas y límites

- Se aplica cero o un reembolso por caso, conforme a la cardinalidad del modelo ER. El bloqueo del caso y la restricción UNIQUE evitan duplicados simultáneos.
- El caso debe estar en Aprobado al registrar. El registro no lo cierra y no requiere una devolución previa ni un tipo de caso específico, porque HU-10 no establece esas condiciones.
- El estado inicial es Pendiente. La decisión final informada por Finanzas se almacena como `Aprobado` o `Rechazado`; el callback no inicia ni ejecuta pagos.
- Se conserva `monto_reembolsado` como nombre del modelo ER; en esta historia contiene el importe solicitado, todavía sin desembolso.
- No se inventan límites contra el total de la venta, políticas de garantía o tipos de pago. El máximo decimal es el límite técnico de almacenamiento, no una política comercial.
- Autenticación y permisos pertenecen a la historia correspondiente; esta API mantiene el entorno local de desarrollo existente y no acredita acceso seguro para usuarios reales.

Las migraciones `1794652800000-CreateRefundRequests.ts` y `1797000000000-EnableFinanceRefundResults.ts` crean y extienden únicamente la tabla propia. No cambian tablas externas ni reescriben migraciones anteriores. Se deben aplicar antes de usar estas rutas y coordinar cualquier adaptación posterior al esquema compartido.

## Acceso entre servicios

`finance-read.guard.ts`: `FinanceReadGuard.canActivate(context)` admite sesión válida del módulo o el token privado de Finanzas para la consulta GET por ID; no permite acceso anónimo. `finance-callback.guard.ts` acepta el encabezado `FINANCE_CALLBACK_TOKEN`, utilizado por el emisor actual, y el alias anterior `x-finance-callback-token`. Ambos se comparan en tiempo constante con la variable privada `FINANCE_CALLBACK_TOKEN`. Un token presentado pero incorrecto no se sustituye por una cookie.

Finanzas debe enviar ese encabezado también al consultar GET `/api/postventa/reembolsos/:id`. Su cliente revisado solo envía Accept, por lo que esa adaptación externa sigue pendiente. No se quitó la autenticación para hacer funcionar una llamada anónima. El retorno de aprobación/rechazo usa el encabezado actual; la configuración privada y las pruebas entre servicios deben comprobarse con el equipo.
