# Registro de solicitudes — HU-01

## Relación con el ERP

El adaptador lee `erp_compra` por `id_compra` y `erp_compra_linea` por `id_pedido`
para identificar al cliente y validar las líneas. `id_compra` corresponde a
`id_venta` en local y a `id_pedido` en Neon. Consulta la
[guía de persistencia](../database/README.md#vistas-de-compras).

`reclamo` conserva los cinco campos del diagrama: `id_reclamo`, `id_venta`,
`id_cliente`, `motivo` y `estado`. El diagrama no representa el tipo ni la
selección de productos que exige HU-01. Para conservarlos se agregan dos tablas
auxiliares **propias de Postventa**: `registro` y
`registro_producto`. Son una extensión explícita del diagrama, necesaria
para esos criterios, y deben incorporarse a su documentación compartida.
No representan la ejecución de un cambio, devolución o reembolso.

## Archivos

| Archivo | Funciones, entradas, salidas y dependencias |
| --- | --- |
| `request.types.ts` | `RequestType`: cuatro tipos. `INITIAL_STATUS`: Abierto. `Purchase`: proyección interna de venta, cliente y líneas. `PurchaseGateway.findById(id, manager?)` retorna la compra o null; acepta el administrador de la transacción de registro. |
| `database-purchase.gateway.ts` | `DatabasePurchaseGateway.findById` consulta ambas vistas con parámetros SQL. No bloquea filas de los maestros: son tablas de otros módulos sobre las que Postventa solo tiene lectura. Si la BD falla responde 503 sin detalles internos. |
| `create-request.dto.ts` | `CreateRequestDto`: valida ID entero positivo de compra, 1–100 líneas distintas, tipo y motivo de 1–2000 caracteres. Recorta espacios. Los límites son técnicos. |
| `request.entity.ts` | `RequestEntity`: los cinco campos de `reclamo`; su ID se genera en PostgreSQL. |
| `request-registration.entity.ts` | `RequestRegistrationEntity`: tipo y fecha en `registro`, vinculados uno a uno por `id_reclamo`. |
| `request-item.entity.ts` | `RequestItemEntity`: selección de líneas en `registro_producto`, mediante `id_detalle_ped`, sin duplicar maestros. |
| `requests.service.ts` | `purchaseContext(id, manager?)`: carga venta o devuelve 404. `create(dto)`: vuelve a verificar la compra dentro de una transacción, deriva cliente, valida pertenencia y guarda caso, metadatos, historial inicial y líneas en la misma transacción. Retorna ID, tipo, fecha y estado. |
| `requests.controller.ts` | `RequestsController`: expone únicamente el contexto de compra y el registro. |
| `requests.module.ts` | `RequestsModule`: registra entidades y conecta `PurchaseGateway` con el adaptador PostgreSQL. |

## API interna compatible

- `GET /postventa/compras/:id`: recibe `id_compra`; devuelve `Purchase`.
- `POST /postventa/solicitudes`: cuerpo
  `{"purchaseId":10,"purchaseItemIds":[30],"type":"Reclamo","reason":"Faltan piezas."}`.
  `purchaseId` representa `id_compra`; `purchaseItemIds` contiene `id_detalle_ped`.
  Los números del ejemplo corresponden al entorno ficticio de demostración local.
- Respuesta 201: `id` (id_reclamo), `purchaseId`, `customerId`, `purchaseItemIds`,
  `type`, `reason`, `status`, `createdAt`. El contrato del frontend se conserva.
- 400: datos inválidos o productos ajenos; 404: venta ausente;
  503: estructuras/BD no disponibles o fallo de escritura. Cliente y estado
  nunca se aceptan del navegador. Sin datos compartidos no se inventan compras.

La autenticación, aprobación, seguimiento, KPIs y operaciones financieras o de
inventario pertenecen a otras historias y no se implementan aquí. La disponibilidad
de una venta no implica aplicar reglas de garantía, despacho u otras políticas
que no están especificadas en HU-01.

Para HU-15, `RequestsController.create` entrega `request.user` (sesión validada por `AuthGuard`) a `RequestsService.create(input, user?)`, que guarda `usuario_id` y `usuario_nombre` en el evento inicial del historial. El usuario nunca se acepta en el cuerpo.

Para HU-18, `RequestsService.create` guarda el evento inicial con la fecha exacta de `registro`, mediante INSERT SELECT en la misma transacción. Esto evita usar un reloj diferente o truncar precisión al convertir el instante en JavaScript. El contrato HTTP de registro se conserva.
