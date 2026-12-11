# Persistencia

El modelo usa `reclamo`, `registro`, `registro_producto`, `historial` y `resolucion`.
`DATABASE_SCHEMA` configura el esquema y el `search_path` de Postventa.
`INVENTORY_SCHEMA` configura las lecturas de Inventario.

- `database-options.ts`: `databaseOptions(read)` recibe una función de lectura de
  variables y devuelve opciones PostgreSQL para aplicación y migraciones. Exige
  host, base, usuario y contraseña; valida puerto y SSL. Los errores solo indican
  nombres de variables. Local usa SSL desactivado por defecto; remoto exige SSL
  con certificado verificado, salvo selección explícita de `DATABASE_SSL=false`.
  No crea conexiones, tablas ni datos.

- `data-source.ts`: exporta el `DataSource` PostgreSQL, lee `DATABASE_*` y descubre
  entidades y migraciones con rutas relativas, tanto en `src` como en `dist`.
- `registration-upgrade.ts`: `ensureSharedSchema(runner)` comprueba las estructuras
  externas sin crearlas; `ensureCaseTable(runner)` conserva o crea RECLAMO y prepara
  sus FK y generador de IDs; `copyLegacyRequests(runner)` valida y copia solicitudes
  antiguas sin borrarlas. Las funciones reciben el QueryRunner de la migración y
  retornan `Promise<void>`; cualquier inconsistencia revierte la operación.
- `migrations/`: DDL y actualización versionados.

`synchronize` permanece desactivado. En local, cargar primero el SQL de los módulos
externos y aplicar `npm run migration:run` desde backend. El modo de demostración local carga maestros mínimos ficticios de forma explícita; el adaptador de la aplicación siempre consulta la base configurada.

- `demo-runner.ts`: `validateDemoTarget(environment)` restringe datos ficticios a hosts locales y nombres de base permitidos. `loadDemoData(db, mode)` recibe un `DataSource` conectado y `prepare` o `seed`, lee el SQL correspondiente y lo ejecuta dentro de una transacción con bloqueo asesor. Devuelve `Promise<void>` y propaga errores para revertir la carga. El ejecutable solo actúa con `POSTVENTA_DEMO_DATA=true`; no imprime credenciales.
- `../../database/demo/cases.sql`: semilla local de casos y su trazabilidad; se ejecuta después de migrar. Ver documentación de esa carpeta.

Para HU-06, `demo-runner.ts` procesa `cases.sql`, `refunds.sql` y `returns.sql`, en ese orden, durante `seed`. El modo `prepare` extiende únicamente el esquema ficticio local con cantidades de compra, sin sobrescribir valores existentes. La migración de devoluciones no modifica esa tabla externa.

## Datos para indicadores — HU-18

`kpi-source.ts`: `kpiSourceName(schema)` valida y devuelve el identificador SQL calificado de `postventa_datos_kpi`; `createKpiSourceSql(schema, names?)` devuelve el DDL de la vista, con una fila por caso y datos provenientes de las tablas transaccionales. El esquema opcional predeterminado es public; los nombres se validan con `schema-config.ts`. No abre conexiones ni modifica datos. Diccionario, calidad y límites en [KPI_SOURCE.md](KPI_SOURCE.md).

## Vistas de compras

La aplicación lee las compras exclusivamente a través de estas vistas:

| Vista | Columnas |
| --- | --- |
| `erp_compra` | `id_compra`, `id_venta`, `id_pedido`, `id_cliente`, `nombre_cliente` |
| `erp_compra_linea` | `id_detalle_ped`, `id_pedido`, `id_producto`, `nombre_producto`, `cantidad` |

En local se construyen sobre `public.venta`, `public.pedido`, `public.detalle_pedido`,
`public.cliente` y `public.inv_producto`. `id_compra` equivale a `id_venta`.
En Neon se construyen sobre `ecommerce_ventas.ecom_venta`,
`ecommerce_ventas.ecom_pedido`, `ecommerce_ventas.ecom_detalle_pedido`, `master.cliente`
e `inventario.inv_producto`. Allí `id_compra` equivale a `id_pedido` por la FK de
`postventa.reclamo.id_venta` hacia `ecommerce_ventas.ecom_venta(id_pedido)`.

`erp-views.ts` genera el DDL. `createErpViewsSql(schema, source)` recibe el esquema
destino, las tablas fuente y la columna que identifica la compra.
`dropErpViewsSql(schema)` devuelve el SQL para eliminar ambas vistas.

## Neon

`backend/database/neon/03_integracion_postventa.sql` es transaccional e idempotente.
Agrega `usuario_id` y `usuario_nombre` a `historial`, recrea `reembolso` si conserva
la estructura anterior y está vacía, añade restricciones a `cambio_producto`
y crea `erp_compra`, `erp_compra_linea` y `postventa_datos_kpi`. Si `reembolso`
requiere recreación y contiene filas, el script aborta para permitir su conciliación.

Configura la conexión de PostgreSQL de forma privada con el host directo de Neon,
sin `-pooler`, porque el pooler rechaza `search_path`. Desde la raíz, respalda
primero el esquema y aplica el script:

```sh
pg_dump -n postventa -f postventa-respaldo.sql
psql -v ON_ERROR_STOP=1 -f backend/database/neon/03_integracion_postventa.sql
```

Configura el backend con `DATABASE_SCHEMA=postventa`, `INVENTORY_SCHEMA=inventario`
y `DATABASE_SSL=true`. El target `app` del Dockerfile solo ejecuta
`node dist/main.js`, sin correr las migraciones locales.
