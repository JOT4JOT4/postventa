import { DataSource } from 'typeorm';
import { CreateKpiSource1796688000000 } from '../../src/database/migrations/1796688000000-CreateKpiSource';
import { databaseSuite, closeTestDatabase } from '../requests/database-fixture';
import { prepareKpiDatabase, readKpiCase, registerKpiCase, kpiView } from './kpi-fixture';

databaseSuite('HU-18: migración de la fuente de indicadores', () => {
  let db: DataSource;
  beforeAll(async () => { db = await prepareKpiDatabase('kpi_migration'); });
  afterAll(async () => closeTestDatabase(db));

  it('usa el esquema configurado y admite revertir la vista sin borrar registros', async () => {
    const record = await registerKpiCase(db);
    const before = await readKpiCase(db, record.id);
    const runner = db.createQueryRunner();
    await db.undoLastMigration();
    try {
      await runner.connect();
      const migration = new CreateKpiSource1796688000000();
      await migration.down(runner);
      expect(await db.query('SELECT to_regclass($1) AS name', [kpiView(db)])).toEqual([{ name: null }]);
      expect(await db.query('SELECT id_reclamo FROM reclamo WHERE id_reclamo=$1', [record.id]))
        .toEqual([{ id_reclamo: record.id }]);
      await migration.up(runner);
      expect(await readKpiCase(db, record.id)).toEqual(before);
    } finally {
      await runner.release();
      await db.runMigrations();
    }
    expect(await readKpiCase(db, record.id)).toEqual(before);
    expect(await db.runMigrations()).toEqual([]);
  });

  it('es una fuente de lectura y no permite alterar el proceso desde la vista', async () => {
    const record = await registerKpiCase(db);
    for (const sql of [`UPDATE ${kpiView(db)} SET estado_actual='Cerrado' WHERE id_reclamo=$1`,
      `DELETE FROM ${kpiView(db)} WHERE id_reclamo=$1`]) {
      await expect(db.query(sql, [record.id])).rejects.toThrow();
    }
    expect((await readKpiCase(db, record.id)).estado_actual).toBe('Abierto');
  });
});
