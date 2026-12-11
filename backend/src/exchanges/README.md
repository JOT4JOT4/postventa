# Cambios y disponibilidad

Esta carpeta consulta disponibilidad, registra el reemplazo autorizado y revisa evidencia de despacho. Se conecta con casos, devoluciones y datos de lectura de Inventario. No reserva, descuenta stock ni crea despachos.

| Archivo | Responsabilidad, entradas y resultado |
|---|---|
| `create-exchange.dto.ts` | Valida ID positivo del reemplazo y justificación obligatoria. |
| `exchange.types.ts` | Contratos de contexto, registro, movimientos y evidencia. `purchaseId` corresponde a `erp_compra.id_compra` y `orderId` al `id_pedido` de esa vista. |
| `inventory-stock.gateway.ts` | `findAvailability(productId,manager?)` consulta producto y stock por bodega, respetando `INVENTORY_SCHEMA`; devuelve disponibilidad o null. `cantidad_disponible` ya excluye reservas según la operación de Inventario. |
| `exchanges.service.ts`, `exchanges.controller.ts` | Exponen la consulta autenticada GET `/postventa/productos/:id/disponibilidad`. No modifican existencias. |
| `exchange-registration.controller.ts` | GET/POST `/postventa/casos/:id/cambios`; permite consultar a todos los perfiles del módulo y registrar solo a `JEFE_POSTVENTA`. |
| `exchange-registration.service.ts` | Orquesta transacciones de creación y consulta; conserva errores de dominio y oculta errores internos con 503. |
| `exchange-create.ts` | `createExchangeRecord(manager,inventory,caseId,input)` bloquea el caso, valida aprobación, devolución recibida y disponibilidad; inserta un cambio y devuelve el registro. |
| `exchange-consultation.ts` | `readExchangeRecords(manager,caseId)` consulta el registro y sus movimientos mediante el pedido original. Devuelve una lista vacía o un cambio con evidencia informativa. |
| `exchange-reader.ts` | Lecturas SQL parametrizadas del contexto, cambios, recepción y egresos COMPLETADOS. El pedido se obtiene de `erp_compra` mediante `id_compra`. |
| `exchange-tables.ts` | `exchangeTables(manager)` resuelve las tablas del mismo esquema y entidades que usa la conexión, evitando mezclar el modelo local con nombres compartidos fijos. Inventario puede usar su esquema explícito. No adapta automáticamente el resto del ERP. |
| `exchange-rules.ts` | Valida tipo, estado, devolución, duplicados y cantidad neta disponible en una bodega. No resta nuevamente `cantidad_reservada`. |
| `exchange-dispatch.rules.ts` | `evaluateDispatchEvidence(movements,expected)` detecta ausencia, despacho parcial, evidencia compatible o inconsistencia de producto, pedido, devolución y cantidades. No ejecuta el despacho. |
| `exchange-closure.rules.ts` | `assertExchangeClosureAllowed(context)` exige un único reemplazo, evidencia completa y contrato confirmado para cerrar un cambio. |
| `exchange-completion.ts` | `verifyExchangeCompletion(manager,caseId,current,next)` se ejecuta dentro de la transacción de cambio de estado y antes de guardar estado/historial. Solo afecta al cierre de casos de tipo Cambio. |
| `exchanges.module.ts` | Registra consultas, controladores y adaptador de Inventario. |

## Cierre y acuerdo de despacho

La pauta y el modelo ER describen la integración y las referencias, pero no acreditan que todo EGRESO asociado a `id_devolucion` e `id_pedido` confirme por sí solo un reemplazo. El documento de entradas/salidas contempla autorización de redespacho hacia Logística sin precisar ese contrato de confirmación.

Por ello `POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED=false` bloquea el cierre incluso si la evidencia es compatible. Configurar true solo cuando ambos equipos hayan confirmado que un EGRESO COMPLETADO, con esa devolución, pedido, producto y cantidad, acredita el reemplazo. No activar esta opción para ocultar la falta de un despacho. El caso continúa Aprobado y su resolución final no se habilita mientras el cierre sea rechazado.

La migración local `1797200000000-CreateProductExchanges.ts` crea `cambio_producto` con referencias restrictivas y un registro por caso. En Neon, `03_integracion_postventa.sql` ajusta las restricciones de `cambio_producto`.
