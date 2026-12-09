import { MigrationInterface, QueryRunner } from 'typeorm';
import { createKpiSourceSql, kpiSourceName } from '../kpi-source';

export class CreateKpiSource1796688000000 implements MigrationInterface {
  private schema(runner: QueryRunner): string {
    return runner.connection.options.type === 'postgres'
      ? runner.connection.options.schema ?? 'public' : 'public';
  }

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(createKpiSourceSql(this.schema(runner)));
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP VIEW ${kpiSourceName(this.schema(runner))}`);
  }
}
