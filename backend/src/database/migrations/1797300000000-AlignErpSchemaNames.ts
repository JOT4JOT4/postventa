import { MigrationInterface, QueryRunner } from 'typeorm';
import {
  createKpiSourceSql, kpiSourceName, KPI_SOURCE_TABLES, LEGACY_KPI_SOURCE_TABLES,
} from '../kpi-source';
import { createErpViewsSql, dropErpViewsSql } from '../erp-views';

/**
 * Iguala la base local con el esquema `postventa` del ERP compartido (Neon):
 * - renombra las tablas propias a `registro`, `registro_producto`, `historial` y `resolucion`;
 * - crea las vistas de integración `erp_compra` y `erp_compra_linea` sobre los maestros locales.
 *
 * En Neon estas tablas ya existen con esos nombres y las vistas se crean con
 * `database/neon/03_integracion_postventa.sql`; esta migración es solo local.
 */
const RENAMES: [string, string][] = [
  ['postventa_registro', 'registro'],
  ['postventa_registro_producto', 'registro_producto'],
  ['postventa_historial', 'historial'],
  ['postventa_resolucion', 'resolucion'],
];

export class AlignErpSchemaNames1797300000000 implements MigrationInterface {
  private schema(runner: QueryRunner): string {
    return runner.connection.options.type === 'postgres'
      ? runner.connection.options.schema ?? 'public' : 'public';
  }

  async up(runner: QueryRunner): Promise<void> {
    const schema = this.schema(runner);
    await runner.query(`DROP VIEW IF EXISTS ${kpiSourceName(schema)}`);
    for (const [from, to] of RENAMES) {
      await runner.query(`ALTER TABLE "${schema}"."${from}" RENAME TO "${to}"`);
    }
    await runner.query(createKpiSourceSql(schema, KPI_SOURCE_TABLES));
    await runner.query(createErpViewsSql(schema, {
      sales: `"${schema}"."venta"`,
      orders: `"${schema}"."pedido"`,
      orderLines: `"${schema}"."detalle_pedido"`,
      customers: `"${schema}"."cliente"`,
      products: `"${schema}"."inv_producto"`,
      purchaseIdColumn: 'id_venta',
    }));
  }

  async down(runner: QueryRunner): Promise<void> {
    const schema = this.schema(runner);
    await runner.query(dropErpViewsSql(schema));
    await runner.query(`DROP VIEW IF EXISTS ${kpiSourceName(schema)}`);
    for (const [from, to] of [...RENAMES].reverse()) {
      await runner.query(`ALTER TABLE "${schema}"."${to}" RENAME TO "${from}"`);
    }
    await runner.query(createKpiSourceSql(schema, LEGACY_KPI_SOURCE_TABLES));
  }
}
