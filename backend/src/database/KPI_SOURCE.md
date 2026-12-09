# Fuente de datos para indicadores — HU-18

## Responsabilidad

La vista PostgreSQL `postventa_datos_kpi` organiza los datos ya persistidos por el módulo. Tiene **una fila por caso**, no una por producto, evento o movimiento financiero. No calcula tasas ni promedios, no crea un dashboard y no incorpora tablas o reglas de otros módulos.

Se crea mediante `1796688000000-CreateKpiSource.ts`, después de las migraciones transaccionales existentes. Usa el esquema configurado en TypeORM; por defecto, `public`. `down` elimina únicamente la vista, sin borrar solicitudes, historial, devoluciones o reembolsos. `synchronize` continúa desactivado.

## Diccionario de columnas

| Columna | Origen y significado |
|---|---|
| `id_reclamo` | Identificador único del caso; clave y grano de la fuente. |
| `id_venta`, `id_cliente` | Referencias almacenadas en el caso; no son IDs de pedido ni denominadores globales de ventas. |
| `tipo_solicitud` | Clasificación original en `postventa_registro`: Reclamo, Cambio, Devolución o Reembolso. NULL si no existe antecedente. |
| `estado_actual` | Estado persistido actualmente en `reclamo`. |
| `caso_terminal` | Verdadero cuando el estado actual es Cerrado o Rechazado. No significa que un pago o movimiento externo esté ejecutado. |
| `fecha_registro` | Fecha original de la solicitud, tomada de sus metadatos. No se sustituye por la fecha de migración o consulta. |
| `fecha_primera_revision` | Primer cambio real hacia En revisión registrado en el historial. |
| `fecha_aprobacion` | Primer cambio real hacia Aprobado. |
| `fecha_rechazo` | Primer cambio real hacia Rechazado. |
| `fecha_cierre` | Primer cambio real hacia Cerrado. Se mantiene NULL para un caso únicamente rechazado. |
| `fecha_termino` | Primer cambio real hacia Cerrado o Rechazado. Permite distinguir fin de atención de cierre estricto; la población de cada indicador se define en HU-19. |
| `estado_final` | Estado terminal actual del caso; NULL mientras está activo. |
| `resultado_final` | Texto de resolución efectivamente guardado por el encargado; no se infiere desde el tipo o el estado. NULL si todavía no fue documentado. |
| `fecha_registro_resolucion` | Momento en que se guardó el texto de resolución. Puede ser posterior al término del caso; no sustituye su fecha de cierre. |
| `cantidad_eventos` | Número de entradas del historial. Es un entero PostgreSQL de 64 bits. |
| `id_devolucion`, `id_producto_devuelto`, `cantidad_devuelta`, `fecha_devolucion` | Antecedentes de la devolución registrada en Postventa. Una fecha DATE ingresada por el encargado; no acredita recepción física ni incremento de stock. |
| `id_reembolso`, `fecha_solicitud_reembolso`, `monto_solicitado_reembolso`, `estado_reembolso` | Solicitud de reembolso persistida. NUMERIC conserva precisión decimal. El nombre físico `monto_reembolsado` se presenta como solicitado: Pendiente no equivale a dinero pagado. |
| `observaciones_datos` | Lista de antecedentes faltantes o inconsistencias detectables por la fuente. No modifica datos originales. |
| `datos_completos` | Verdadero si no hay observaciones para la etapa actual del caso. Un caso abierto puede tener datos completos aunque todavía no exista resultado final. |

Los hitos del historial exigen un estado anterior conocido y un cambio efectivo. Una entrada inicial de migración que diga Cerrado no demuestra cuándo ocurrió el cierre. No se utiliza para fabricar `fecha_cierre` o `fecha_termino`.

## Fechas y resultado

La fecha del evento inicial se copia directamente desde `postventa_registro.fecha_registro`, preservando incluso la precisión de PostgreSQL. Los cambios de estado y el registro del resultado usan `clock_timestamp()` dentro de la transacción, después del bloqueo del caso. Así no dependen del reloj del equipo que ejecuta el backend ni de una transacción que haya empezado antes de esperar un bloqueo.

Los eventos y la resolución usan TIMESTAMPTZ. Para consumirlos se debe acordar una única zona de presentación, conservando el instante original; no convertirlos a textos locales antes de calcular diferencias. `fecha_devolucion` sigue siendo DATE porque identifica un día declarado, no un instante de recepción.

HU-18 no cambia las transiciones ni obliga a cerrar, aprobar, devolver o reembolsar de otra forma. Un caso terminal sin resolución aparece con `sin_resultado_final`; cuando se guarda el resultado por la API existente, la vista se actualiza sin sincronización adicional.

## Observaciones de calidad

| Código | Significado |
|---|---|
| `sin_fecha_registro` | No hay metadatos con la fecha original. |
| `sin_tipo_solicitud` | No existe clasificación original disponible. |
| `historial_inicial_incompleto` | Falta la entrada inicial o hay más de una. |
| `estado_sin_trazabilidad` | El último estado del historial no coincide con el caso, o falta historial. |
| `historial_inconsistente` | El primer evento no es inicial, falta la cadena entre estados o retroceden las fechas por orden de ID de evento. |
| `fechas_inconsistentes` | Un evento o solicitud de reembolso precede al ingreso, o el resultado se documenta antes del término conocido. |
| `termino_sin_fecha` | El caso es terminal pero no hay transición que acredite cuándo terminó. |
| `sin_resultado_final` | El caso es terminal y no tiene un texto de resolución no vacío. |
| `resolucion_sin_estado_terminal` | Hay resultado guardado para un caso que actualmente no es terminal. |

Estas comprobaciones no certifican toda la calidad del ERP ni reemplazan la validación transaccional. Conservar las filas incompletas permite revisar el historial sin inventar fechas. No filtrar ciegamente por `datos_completos` para todos los futuros indicadores: cada cálculo debe definir los campos necesarios y mostrar sus exclusiones.

## Consulta y conexión posterior

En una base local ya preparada y migrada:

```sql
SELECT * FROM public.postventa_datos_kpi ORDER BY id_reclamo;
SELECT id_reclamo, observaciones_datos FROM public.postventa_datos_kpi
WHERE NOT datos_completos ORDER BY id_reclamo;
```

Si TypeORM usa otro esquema, sustituir `public` por ese esquema validado. No se añadieron endpoints públicos de analítica ni exportaciones sin autenticación. El consumidor debe usar una conexión con acceso de lectura y credenciales fuera del código. La autorización de usuarios de la aplicación sigue siendo su historia específica.

Los datos reflejan lo registrado por la aplicación: si se usa la semilla local, siguen siendo datos ficticios; los casos creados mediante formularios se consultan desde su persistencia, sin números inventados ni arreglos en memoria. HU-19 debe validar los datos del entorno integrado antes de presentar indicadores como resultados reales del negocio.

Los denominadores de pedidos despachados, ventas y líneas LEGO requieren referencias externas y acuerdos. No se calculan aquí ni se sustituyen por el número de casos de Postventa. Tampoco se acredita el pago final por una solicitud Pendiente.

La migración corresponde a los nombres físicos del modelo actual de Postventa. La adaptación de todos los nombres y tablas del ERP compartido sigue pendiente de su integración: no ejecutar este historial sobre Neon sin validar primero dicha correspondencia. No se conectó ni se modificó la base oficial al implementar HU-18.

## Trazabilidad de los criterios de aceptación

| Criterio HU-18 | Evidencia implementada |
|---|---|
| Fechas necesarias para calcular tiempos | Ingreso original, historial con reloj de PostgreSQL y hitos separados de revisión, aprobación, rechazo, cierre, término y registro de resolución. |
| Tipo de solicitud registrado | Se conserva la clasificación original y se consulta sin deducirla del tratamiento realizado. |
| Resultado final registrado | Se conserva el texto y la fecha guardados mediante el formulario/API de resolución. Un resultado pendiente se identifica sin inventar uno. |
| Estados relevantes registrados | Historial transaccional, estado actual, estado final y comprobación de continuidad/trazabilidad. |
| Datos utilizables para futuros KPIs | Vista de lectura con grano de caso, referencias, tratamientos registrados, diccionario y observaciones de calidad. |

Las pruebas HTTP y PostgreSQL de `backend/test/metrics/` verifican estos criterios en los procesos disponibles. No acreditan que se hayan completado integraciones externas o que existan datos reales de negocio en la base oficial.
