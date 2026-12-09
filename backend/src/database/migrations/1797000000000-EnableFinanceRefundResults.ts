import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnableFinanceRefundResults1797000000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`DO $$
      DECLARE status_constraint text;
      BEGIN
        SELECT conname INTO status_constraint
        FROM pg_constraint
        WHERE conrelid = 'reembolso'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) LIKE '%estado%'
        LIMIT 1;
        IF status_constraint IS NOT NULL THEN
          EXECUTE format('ALTER TABLE reembolso DROP CONSTRAINT %I', status_constraint);
        END IF;
      END $$`);
    await runner.query(`ALTER TABLE reembolso
      ADD CONSTRAINT ck_reembolso_estado
      CHECK (estado IN ('Pendiente', 'Aprobado', 'Rechazado'))`);
    await runner.query(`ALTER TABLE reembolso
      ADD COLUMN id_operacion_finanzas varchar(100) NULL,
      ADD COLUMN detalle_finanzas varchar(2000) NULL`);
  }

  async down(): Promise<void> {
    throw new Error('La reversión requiere conciliación manual para conservar los resultados informados por Finanzas.');
  }
}
