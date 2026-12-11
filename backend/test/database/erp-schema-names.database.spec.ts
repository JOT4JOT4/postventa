import { DataSource } from 'typeorm';
import { databaseSuite, openTestDatabase, closeTestDatabase } from '../requests/database-fixture';
import { createSharedFixture } from '../requests/shared-schema.fixture';

const finalTables = ['registro', 'registro_producto', 'historial', 'resolucion'];
const legacyTables = finalTables.map(name => `postventa_${name}`);
const erpViews = ['erp_compra', 'erp_compra_linea'];

databaseSuite('Nombres de tablas y vistas de integración ERP', () => {
  let db: DataSource;

  beforeEach(async () => {
    db = await openTestDatabase('erp_schema_names');
    await createSharedFixture(db);
    await db.runMigrations();
  });
  afterEach(async () => closeTestDatabase(db));

  async function relations(view: boolean): Promise<string[]> {
    const names = view ? erpViews : [...finalTables, ...legacyTables];
    const rows: { table_name: string; table_type: string }[] = await db.query(`
      SELECT table_name, table_type FROM information_schema.tables
      WHERE table_schema = current_schema() AND table_name = ANY($1::text[])
      ORDER BY table_name`, [names]);
    return rows.map(row => {
      expect(row.table_type).toBe(view ? 'VIEW' : 'BASE TABLE');
      return row.table_name;
    });
  }

  it('expone las tablas con los nombres del ERP y retira los nombres anteriores', async () => {
    expect(await relations(false)).toEqual([...finalTables].sort());
  });

  it('expone las compras y sus líneas con los datos del fixture', async () => {
    expect(await relations(true)).toEqual(erpViews);
    expect(await db.query('SELECT * FROM erp_compra ORDER BY id_compra')).toEqual([
      { id_compra: 10, id_venta: 10, id_pedido: 100, id_cliente: 20, nombre_cliente: 'Cliente ficticio de prueba' },
      { id_compra: 11, id_venta: 11, id_pedido: 101, id_cliente: 21, nombre_cliente: 'Otro cliente ficticio' },
      { id_compra: 12, id_venta: 12, id_pedido: 102, id_cliente: 20, nombre_cliente: 'Cliente ficticio de prueba' },
    ]);
    expect(await db.query('SELECT * FROM erp_compra_linea ORDER BY id_detalle_ped')).toEqual([
      { id_detalle_ped: 30, id_pedido: 100, id_producto: 40, nombre_producto: 'Set ficticio A', cantidad: 3 },
      { id_detalle_ped: 31, id_pedido: 100, id_producto: 41, nombre_producto: 'Set ficticio B', cantidad: 3 },
      { id_detalle_ped: 32, id_pedido: 101, id_producto: 40, nombre_producto: 'Set ficticio A', cantidad: 3 },
    ]);
  });

  it('revierte la última migración, conserva registros y restaura la fuente KPI', async () => {
    const [{ id_reclamo: caseId }] = await db.query(`INSERT INTO reclamo(id_venta,id_cliente,motivo)
      VALUES (10,20,'Caso para comprobar la reversión') RETURNING id_reclamo`);
    await db.query("INSERT INTO registro(id_reclamo,tipo) VALUES ($1,'Cambio')", [caseId]);
    const readKpi = () => db.query('SELECT * FROM postventa_datos_kpi WHERE id_reclamo=$1', [caseId]);
    const before = await readKpi();
    expect(before).toHaveLength(1);

    await db.undoLastMigration();

    expect(await relations(false)).toEqual([...legacyTables].sort());
    expect(await relations(true)).toEqual([]);
    expect(await db.query('SELECT tipo FROM postventa_registro WHERE id_reclamo=$1', [caseId]))
      .toEqual([{ tipo: 'Cambio' }]);
    expect(await readKpi()).toEqual(before);

    const migrations = await db.runMigrations();
    expect(migrations.map(migration => migration.name)).toEqual(['AlignErpSchemaNames1797300000000']);
    expect(await relations(false)).toEqual([...finalTables].sort());
    expect(await relations(true)).toEqual(erpViews);
    expect(await readKpi()).toEqual(before);
  });
});
