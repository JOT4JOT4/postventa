# Pruebas de integración de Postventa

Sistemas de Información II · Grupo 8 Postventa · Empresa de sets LEGO

## Objetivo y alcance

Documentar cuatro flujos entre Postventa y otros módulos del ERP para cubrir la pauta de al menos dos pruebas de integración cruzada. Los resultados persistidos corresponden al corte informado de Neon, base `si2_22026`, del 11-12-2026. Los pasos describen cómo demostrar los flujos en la aplicación. Las consultas son de lectura y requieren acceso a los esquemas consultados.

| ID | Módulos | Tipo de integración | Estado |
|---|---|---|---|
| PI-01 | Postventa → Inventario | Registro de devolución y lectura de recepción por identificador común | Verificada con dos recepciones en Neon |
| PI-02 | e-Commerce y maestros → Postventa | Consulta de compra y líneas canónicas mediante vistas ERP | Verificada con referencias persistidas en Neon |
| PI-03 | RRHH → Postventa | Inicio de sesión, roles vigentes y autoría del historial | Empleado y autoría verificados. Demo de acceso y permisos pendiente |
| PI-04 | Postventa ↔ Finanzas | Evento HTTP v1, consulta de la solicitud y notificación de resultado | Pendiente de configuración en Finanzas |

La ejecución automatizada informada registró 56 suites y 511 pruebas aprobadas en Jest con PostgreSQL, y 147 pruebas aprobadas en Vitest. La [prueba de vistas ERP](../backend/test/database/erp-schema-names.database.spec.ts) verifica nombres y lecturas con datos de prueba. La [prueba del publicador](../backend/test/refunds/finance-refund.publisher.spec.ts) cubre el sobre, la clave de envío y las respuestas simuladas. Los resultados automatizados y el corte de Neon respaldan evidencias distintas.

## PI-01 · Postventa → Inventario: devolución

**Objetivo.** Relacionar la devolución registrada por Postventa con la recepción física registrada por Inventario.

**Precondiciones.** Sesión de Postventa, caso en estado Aprobado que admita devolución, línea asociada con saldo de unidades disponible y acceso a la consulta de Inventario.

**Datos de entrada.** Caso 12, tipo Devolución, línea 1, producto 1, una unidad y fecha declarada 09-12-2026. El formulario requiere un motivo. Para el segundo cruce histórico se usan el caso 13, la línea 2, el producto 2 y la fecha declarada 08-12-2026.

**Pasos.**

1. En `Casos`, abrir el detalle y pulsar `Consultar devolución`. Para un caso equivalente aún sin devolución, seleccionar la línea, indicar cantidad, fecha y motivo, y pulsar `Registrar devolución`.
2. Coordinar la recepción en Inventario con el identificador de la devolución. Para mostrar la evidencia ya registrada, abrir los casos 12 y 13 y consultar la devolución existente.
3. Pulsar `Actualizar devolución` y revisar recepción, bodega, cantidad y fecha informadas.

**Resultado esperado.** Postventa guarda la devolución y consulta los movimientos completados vinculados por `id_devolucion`. Inventario registra sus propios movimientos. La consulta de Postventa distingue la recepción pendiente de una recepción con movimiento de devolución y reconoce daño si además existe un ajuste válido en la consulta.

**Resultado obtenido.** La devolución 1 del caso 12 enlazó con el movimiento 166 de Inventario, pedido 1, registrado el 09-12-2026 a las 02:20:43 −03. La devolución 2 del caso 13 enlazó con el movimiento 167, registrado el 09-12-2026 a las 02:20:51 −03. Ambos movimientos son `DEVOLUCION`, estado `COMPLETADO`, con una unidad en bodega 1. El primero corresponde al producto 1 y el segundo al producto 2.

**Consulta de evidencia.**

```sql
SELECT d.id_devolucion, d.id_reclamo, d.id_detalle_ped, d.id_producto,
       d.fecha_devolucion, m.id_movimiento, m.tipo_operacion, m.estado,
       m.fecha_registro, md.id_bodega, md.cantidad
FROM postventa.devolucion AS d
JOIN inventario.inv_movimiento AS m ON m.id_devolucion = d.id_devolucion
JOIN inventario.inv_detalles_movimiento AS md ON md.id_movimiento = m.id_movimiento
WHERE d.id_devolucion IN (1, 2)
  AND m.tipo_operacion = 'DEVOLUCION' AND m.estado = 'COMPLETADO'
ORDER BY d.id_devolucion, m.id_movimiento;
```

**Casos negativos.** Se rechaza un caso sin aprobación, de tipo Reembolso, con devolución duplicada o con una línea ajena a la compra o al caso. También se rechaza una cantidad superior al saldo de unidades compradas aún sin devolver. [Servicio de devoluciones](../backend/src/returns/returns.service.ts) · [Consulta de Inventario](../backend/src/returns/inventory-return.gateway.ts)

## PI-02 · e-Commerce y maestros → Postventa: registro con compra canónica

**Objetivo.** Registrar un caso con el cliente y las líneas derivados de la compra del ERP.

**Precondiciones.** Sesión de Postventa, compra y líneas disponibles en las vistas ERP. Ambas vistas se definen sobre `ecommerce_ventas.ecom_venta`, `ecom_pedido`, `ecom_detalle_pedido`, `master.cliente` e `inventario.inv_producto`.

**Datos de entrada.** Usar la compra canónica y la línea que devuelve la segunda consulta de evidencia para el caso 12 de referencia. Para un registro de demo, seleccionar Devolución e ingresar un motivo de prueba.

**Pasos.**

1. Abrir `Registrar solicitud` y consultar el identificador de compra.
2. Comprobar el cliente y los productos que muestra el formulario. Seleccionar la línea de la compra, elegir el tipo y completar el motivo.
3. Pulsar `Registrar solicitud`, abrir el enlace al caso creado y cotejar el identificador de compra y los productos.

**Resultado esperado.** El caso nace Abierto. El backend resuelve el cliente a partir de la compra y guarda caso, metadatos, evento inicial y líneas en una transacción. En Neon, `reclamo.id_venta` almacena `erp_compra.id_compra`, cuyo valor se toma de `ecom_venta.id_pedido`.

**Resultado obtenido.** Los 108 casos referenciaron 10 compras existentes, con cero discrepancias de cliente. Las claves foráneas informadas en Neon vinculan `reclamo.id_venta` con `ecommerce_ventas.ecom_venta(id_pedido)`, `registro_producto.id_detalle_ped` y `devolucion.id_detalle_ped` con `ecommerce_ventas.ecom_detalle_pedido`, y `devolucion.id_producto` y `cambio_producto.id_producto_nuevo` con `inventario.inv_producto`.

**Consulta de evidencia.** Para revisar un alta de demo, sustituir el 12 en la segunda consulta por el ID que devuelve el formulario.

```sql
SELECT count(*) AS casos, count(DISTINCT c.id_compra) AS compras_existentes,
       count(*) FILTER (WHERE c.id_compra IS NULL) AS compras_sin_coincidencia,
       count(*) FILTER (WHERE c.id_compra IS NOT NULL
                         AND r.id_cliente IS DISTINCT FROM c.id_cliente) AS clientes_distintos
FROM postventa.reclamo AS r
LEFT JOIN postventa.erp_compra AS c ON c.id_compra = r.id_venta;

SELECT r.id_reclamo, c.id_compra, c.id_venta, c.id_pedido, c.id_cliente,
       l.id_detalle_ped, l.id_producto, l.cantidad
FROM postventa.reclamo AS r
JOIN postventa.erp_compra AS c ON c.id_compra = r.id_venta
JOIN postventa.registro_producto AS rp ON rp.id_reclamo = r.id_reclamo
JOIN postventa.erp_compra_linea AS l
  ON l.id_detalle_ped = rp.id_detalle_ped AND l.id_pedido = c.id_pedido
WHERE r.id_reclamo = 12;
```

**Casos negativos.** Una compra inexistente produce un 404. Si se envía una línea de otra compra, el backend devuelve un 400 y el caso queda sin registrar. [Servicio de solicitudes](../backend/src/requests/requests.service.ts) · [Vistas ERP](../backend/src/database/erp-views.ts) · [SQL de integración](../backend/database/neon/03_integracion_postventa.sql)

## PI-03 · RRHH → Postventa: autenticación y roles

**Objetivo.** Demostrar que el acceso utiliza la sesión del portal RRHH, que los permisos corresponden a roles vigentes y que el historial atribuye las acciones al empleado.

**Precondiciones.** Portal RRHH disponible, validación de firma configurada y acceso de Postventa a `GET {RRHH_API_URL}/hr/modules/postventa/users` con `X-Caller-Module` y `X-Module-API-Key`.

**Datos de entrada.** Empleado 645 activo con rol `JEFE_POSTVENTA` según el corte informado. Para demostrar la restricción se necesita además una cuenta con solo `ANALISTA_POSTVENTA` o `ASISTENTE_POSTVENTA`.

**Pasos.**

1. Iniciar sesión en el portal RRHH y abrir Postventa desde allí. El portal entrega el JWT HS256 en el fragmento `#token=<JWT>`, que el frontend recoge y elimina de la URL.
2. Abrir `Casos` con la cuenta Jefe y efectuar una transición permitida sobre un caso de demo. Revisar el historial del caso.
3. Repetir el ingreso con una cuenta de permisos menores y comprobar los controles disponibles en el detalle.

**Resultado esperado.** El backend valida el JWT y consulta los roles vigentes en RRHH. Jefe y Analista pueden gestionar estados según sus permisos. Analista puede derivar a revisión y las operaciones de aprobación, rechazo y cierre corresponden a Jefe. Asistente puede registrar y consultar casos, pero carece del permiso de cambiar estados.

**Resultado obtenido.** El corte informa que RRHH tiene activo al empleado 645 con rol `JEFE_POSTVENTA` y que Postventa conserva eventos de historial con `usuario_id` 645. Queda ejecutar en la demo el ingreso desde el portal con ambas cuentas, el cambio de estado autorizado y la comprobación de los controles según rol. Adjuntar el detalle con el evento atribuido al empleado y una captura de la vista con permisos menores, con la sesión fuera de cuadro.

**Consulta de evidencia.** Acredita autoría persistida en Postventa. La vigencia del rol se comprueba en RRHH durante el ingreso.

```sql
SELECT id_reclamo, id_historial, usuario_id, estado_anterior, estado_nuevo, fecha_cambio
FROM postventa.historial
WHERE usuario_id = '645'
ORDER BY fecha_cambio DESC, id_historial DESC
LIMIT 20;
```

**Casos negativos.** Un JWT ausente, inválido o vencido, o un empleado sin acceso vigente, produce 401. Un usuario autenticado sin permiso para la operación recibe 403. [Validación de sesión y roles](../backend/src/auth/auth.service.ts) · [Permisos de casos](../backend/src/cases/cases.controller.ts) · [Reglas por rol](../backend/src/cases/case-writer.ts)

## PI-04 · Postventa ↔ Finanzas: reembolso

**Objetivo.** Verificar el envío de una solicitud de reembolso desde Postventa y la persistencia del resultado informado por Finanzas.

**Precondiciones.** Caso Aprobado que admita reembolso, sin solicitud previa, y sesión `JEFE_POSTVENTA`. El flujo completo requiere que Finanzas configure su receptor de eventos y que ambos módulos dispongan de la configuración de envío y de notificación.

**Datos de entrada.** ID del caso aprobado elegido para la demo y monto entero positivo en CLP. Si el caso es de tipo Devolución, se requiere haber registrado la devolución.

**Pasos.**

1. Abrir el caso en Postventa, pulsar `Consultar reembolso`, ingresar el monto y elegir `Registrar solicitud de reembolso`.
2. Registrar el ID mostrado y coordinar con Finanzas la revisión del evento recibido. Finanzas consulta el reembolso por ese ID y emite el resultado.
3. Pulsar `Actualizar reembolso` en Postventa y cotejar el estado con el resultado informado por Finanzas.

**Resultado esperado.** Se guarda la solicitud como Pendiente y se intenta publicar `postventa/reembolso.solicitado` v1 a `POST /api/finanzas/integracion/eventos` con `X-Api-Key`. Finanzas consulta `GET /api/postventa/reembolsos/:id` y notifica a `POST /api/postventa/reembolsos/:id/notificacion-finanzas` con `FINANCE_CALLBACK_TOKEN`. Postventa guarda Aprobado o Rechazado y el identificador de operación financiera. Si el envío falla o carece de configuración, la solicitud sigue persistida.

**Resultado obtenido.** En Neon se informaron 12 solicitudes, todas Pendiente, por un total de 97.670 CLP. Estado de integración: **pendiente de configuración en Finanzas**. Queda demostrar recepción del evento, consulta del reembolso y retorno del resultado. Adjuntar la solicitud pendiente y, cuando se ejecute el flujo completo, el evento recibido y el estado final con el mismo ID.

**Consulta de evidencia.** El campo físico `monto_reembolsado` representa el importe solicitado en este flujo.

```sql
SELECT estado, count(*) AS solicitudes, sum(monto_reembolsado) AS monto_solicitado_clp
FROM postventa.reembolso
GROUP BY estado
ORDER BY estado;

SELECT id_reembolso, id_reclamo, fecha_solicitud, estado, id_operacion_finanzas
FROM postventa.reembolso
ORDER BY id_reembolso;
```

**Casos negativos.** Se rechazan montos con decimales, cero o negativos, duplicados, casos sin aprobación y registros desde roles distintos de Jefe. También se rechaza el reembolso para Cambio o para Devolución sin devolución registrada. Una notificación con token inválido se rechaza y un resultado incompatible con otro ya registrado produce conflicto. [Código de reembolsos](../backend/src/refunds/) · [Reglas por tipo](../backend/src/cases/case-actions.ts)

## Evidencias a adjuntar en el informe

| Prueba | Capturas sugeridas |
|---|---|
| PI-01 | Detalle de la devolución y recepción en Postventa, más el resultado SQL que vincula 1 → 166 y 2 → 167. |
| PI-02 | Compra y línea cargadas en el formulario, confirmación con el ID del nuevo caso y consulta que coteja compra, cliente y línea. |
| PI-03 | Acceso desde el portal, historial con autoría y comparación de controles entre Jefe y la cuenta de permisos menores. |
| PI-04 | Solicitud Pendiente y su ID. Tras configurar Finanzas, evento recibido, identificador de operación y estado final visible en Postventa. |

Identificar el ambiente y la fecha de las capturas. Ocultar credenciales, tokens y datos personales que no se requieran como evidencia.
