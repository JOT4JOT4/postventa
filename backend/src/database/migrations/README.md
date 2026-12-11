# Migraciones del modelo local de Postventa

Estas migraciones se conservan sin reescribir. Describen el contrato local del Sprint 2 y no migran automáticamente los esquemas nuevos del ERP compartido. La preparación previa al Sprint 3 alinea las entidades con este historial existente; no modifica bases remotas.

## Archivos

- `1792800000000-CreateRequests.ts`: migración histórica que creó `peticion` y
  `detalle_peticion`. Se mantiene sin reescribir para respetar bases ya migradas.
  `up(queryRunner)` crea ese esquema antiguo; `down` elimina sus tablas y no debe
  ejecutarse sobre datos que se quieran conservar. `.gitkeep` es el marcador original.
- `1792886400000-AlignRegistrationSchema.ts`: `up(runner)` comprueba el esquema
  compartido y actualiza el almacenamiento mediante las funciones de
  `../registration-upgrade.ts`. `down()` se detiene expresamente: la reversión
  exige conciliación manual para no romper referencias de otros módulos.

## Resultado

- `reclamo`: los cinco campos del diagrama; FK a `venta` y `cliente`. Se crea si
  no existe. Si ya existe se conserva, se comprueban sus campos y se completan
  las FK faltantes. Si su ID entero no tenía generador, se añade una secuencia
  para asignar identificadores sin pedirlos al usuario.
- `postventa_registro`: `id_reclamo` PK/FK, `tipo` restringido a los cuatro valores
  y `fecha_registro` con zona horaria.
- `postventa_registro_producto`: ID autogenerado, FK al caso y a
  `detalle_pedido.id_detalle_ped`; unicidad por caso/línea.

Las dos tablas auxiliares amplían el diagrama únicamente para conservar el tipo
seleccionado y los productos exigidos por HU-01, ausentes en RECLAMO. No agregan
funcionalidades ni modifican tablas ajenas. Deben reflejarse en el modelo compartido.

La actualización copia los casos anteriores, sus IDs, motivos, estados, tipos,
fechas y líneas. Mantiene las tablas de origen como archivo; la aplicación deja
de escribirlas. Si falta una referencia del ERP, un cliente no coincide o hay
colisión de IDs con RECLAMO, falla y se revierte la migración completa. No sobrescribe
ni elimina casos. Una segunda ejecución usa el historial de TypeORM y no repite la copia.
La secuencia del nuevo caso se ajusta para no reutilizar IDs existentes.

## Prerrequisito y ejecución

En el entorno local, preparar primero las representaciones mínimas ficticias: `cliente`, `pedido`, `venta`,
`detalle_pedido` e `inv_producto`, con sus claves del diagrama. Luego ejecutar
`npm run migration:run` desde backend. Docker lo hace al iniciar el backend.
Si faltan esas estructuras, la actualización falla con un mensaje administrativo;
no las crea ni incorpora datos ficticios para sustituirlas.

No ejecutar sobre una BD compartida sin coordinar la ventana de migración. La
migración completa corre en una transacción y bloquea escrituras en RECLAMO durante
la copia. Antes de ejecutarla conviene revisar respaldo y correspondencia de los
IDs de casos antiguos con los de las tablas compartidas.

## Recuperación de historial inicial

`1793088000000-BackfillInitialHistory.ts` agrega una entrada inicial solo a casos que no la tengan. `up(runner)` usa fecha y estado inicial de registro cuando existe `postventa_registro`. En registros sin metadatos, conserva el estado conocido y señala que no existe fecha inicial disponible. No modifica estados, notas existentes ni resoluciones. `down()` requiere conciliación manual para no borrar trazabilidad.

## Registro de reembolsos — HU-10

`1794652800000-CreateRefundRequests.ts`: `up(runner)` crea `reembolso` con ID generado, FK a `reclamo`, monto NUMERIC(15,2) positivo, estado inicial Pendiente, fecha con zona y UNIQUE por caso. No altera las tablas previas. `down()` exige conciliación manual para no borrar solicitudes.

`1797000000000-EnableFinanceRefundResults.ts`: amplía el CHECK del estado a Pendiente, Aprobado y Rechazado y agrega referencia/detalle de la operación financiera. El callback `POST /api/postventa/reembolsos/:id_reembolso/notificacion-finanzas` registra la decisión final de Finanzas, no confirma un desembolso. No modifica tablas de Finanzas; `down()` requiere conciliación manual.

## Registro de devoluciones — HU-06

`1794652801000-CreateProductReturns.ts`: `up(runner)` crea únicamente `devolucion`, con ID entero generado, UNIQUE por caso, referencias restrictivas al caso/producto/línea y FK compuesta a las líneas asociadas al caso. Exige cantidad positiva, fecha DATE y motivo no vacío de hasta 2000 caracteres. Índice sobre la línea original para consultar cantidades acumuladas. `down()` exige conciliación manual para conservar datos. La aplicación lee `erp_compra_linea.cantidad`; la fuente externa debe aportar ese campo. La migración no altera tablas de otros módulos.

## Historial con usuario — HU-15

`1797100000000-AddHistoryUser.ts`: `up(runner)` agrega a `postventa_historial` las columnas `usuario_id` y `usuario_nombre`, ambas `varchar(255) NULL`, sin modificar migraciones anteriores ni filas existentes (quedan sin usuario). `down(runner)` elimina solo esas dos columnas. **Solo modelo local:** la base compartida (Neon) usa otros nombres (`postventa.historial`) y no debe migrarse con este archivo; el script de Neon agrega las columnas equivalentes. La vista `postventa_datos_kpi` fija sus columnas al crearse y no depende de las nuevas; si se recreara después de esta migración, revertirla exigiría recrear antes la vista.

## Información para indicadores — HU-18

`1796688000000-CreateKpiSource.ts`: `up(runner)` crea `postventa_datos_kpi` en el esquema configurado usando `../kpi-source.ts`. Expone clasificación, estados, hitos, resultado y tratamientos ya registrados, sin duplicar casos ni fabricar fechas antiguas. `down(runner)` elimina únicamente la vista y conserva los datos originales. Ver el diccionario en `../KPI_SOURCE.md`. No calcula los indicadores ni crea el dashboard de HU-19.

`1797200000000-CreateProductExchanges.ts` crea la tabla local `cambio_producto`, su ID generado, vínculo único con el caso, producto canónico y justificación. `up(runner)` recibe el QueryRunner local y devuelve `Promise<void>`; no escribe tablas de otros módulos. `down()` requiere conciliación manual para no eliminar trazabilidad. En Neon, las restricciones se aplican mediante el script de integración.

## Alineación de nombres con el ERP

`1797300000000-AlignErpSchemaNames.ts` renombra `postventa_registro` a `registro`,
`postventa_registro_producto` a `registro_producto`, `postventa_historial` a
`historial` y `postventa_resolucion` a `resolucion`. `up(runner)` recrea
`postventa_datos_kpi` con los nombres vigentes y crea `erp_compra` y
`erp_compra_linea` sobre los maestros locales. `down(runner)` elimina las vistas
de compras y restaura los nombres y la definición anterior de la vista KPI.

Para preparar Neon usa `03_integracion_postventa.sql` según la
[guía de persistencia](../README.md#neon).
