import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * HU-15: registra en el historial local el usuario autenticado que hizo cada cambio.
 * Las columnas son opcionales para conservar los registros anteriores, que la interfaz
 * muestra como "Usuario no registrado". Solo modelo local: la base compartida del ERP
 * usa otros nombres y no debe migrarse con este archivo.
 */
export class AddHistoryUser1797100000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`ALTER TABLE postventa_historial
      ADD COLUMN usuario_id varchar(255) NULL,
      ADD COLUMN usuario_nombre varchar(255) NULL`);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`ALTER TABLE postventa_historial
      DROP COLUMN usuario_nombre,
      DROP COLUMN usuario_id`);
  }
}
