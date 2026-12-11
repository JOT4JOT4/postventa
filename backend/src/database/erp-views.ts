/**
 * Vistas de integración con los maestros del ERP (capa anticorrupción).
 *
 * El código de Postventa solo consulta `erp_compra` y `erp_compra_linea`; cada
 * entorno las define sobre sus tablas reales:
 * - Local/pruebas: `venta`, `pedido`, `detalle_pedido`, `cliente`, `inv_producto` (shared-schema.sql).
 * - ERP compartido (Neon): `ecommerce_ventas.ecom_venta`, `ecom_pedido`, `ecom_detalle_pedido`,
 *   `master.cliente` e `inventario.inv_producto`.
 *
 * `id_compra` es el identificador que Postventa guarda en `reclamo.id_venta`.
 * En Neon esa columna tiene FK a `ecom_venta(id_pedido)`, por eso allí `id_compra = id_pedido`.
 */
export interface ErpSourceTables {
  sales: string;
  orders: string;
  orderLines: string;
  customers: string;
  products: string;
  /** Columna de `sales` que identifica la compra en `reclamo.id_venta`. */
  purchaseIdColumn: 'id_venta' | 'id_pedido';
}

export const ERP_VIEW_NAMES = { purchases: 'erp_compra', purchaseLines: 'erp_compra_linea' } as const;

const IDENTIFIER = /^(?:"[a-z_][a-z0-9_]*"\.)?"[a-z_][a-z0-9_]*"$/;

function checked(table: string): string {
  if (!IDENTIFIER.test(table)) throw new Error(`Identificador de tabla inválido: ${table}`);
  return table;
}

export function createErpViewsSql(schema: string, source: ErpSourceTables): string {
  const view = (name: string) => `"${schema}"."${name}"`;
  return `
    CREATE VIEW ${view(ERP_VIEW_NAMES.purchases)} AS
      SELECT v.${source.purchaseIdColumn} AS id_compra, v.id_venta, v.id_pedido,
             c.id_cliente, c.nombre::text AS nombre_cliente
      FROM ${checked(source.sales)} v
      JOIN ${checked(source.orders)} p ON p.id_pedido = v.id_pedido
      JOIN ${checked(source.customers)} c ON c.id_cliente = p.id_cliente;
    CREATE VIEW ${view(ERP_VIEW_NAMES.purchaseLines)} AS
      SELECT d.id_detalle_ped, d.id_pedido, d.id_producto,
             pr.nombre_set::text AS nombre_producto, d.cantidad
      FROM ${checked(source.orderLines)} d
      JOIN ${checked(source.products)} pr ON pr.id_producto = d.id_producto;`;
}

export function dropErpViewsSql(schema: string): string {
  return `DROP VIEW IF EXISTS "${schema}"."${ERP_VIEW_NAMES.purchaseLines}";
    DROP VIEW IF EXISTS "${schema}"."${ERP_VIEW_NAMES.purchases}";`;
}
