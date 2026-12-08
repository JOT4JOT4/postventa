import { DataSource } from 'typeorm';
import { RequestsService } from '../../src/requests/requests.service';
import { DatabasePurchaseGateway } from '../../src/requests/database-purchase.gateway';
import { RequestType } from '../../src/requests/request.types';
import { kpiSourceName } from '../../src/database/kpi-source';
import { openTestDatabase } from '../requests/database-fixture';
import { createSharedFixture } from '../requests/shared-schema.fixture';

export async function prepareKpiDatabase(prefix: string) {
  const db = await openTestDatabase(prefix);
  await createSharedFixture(db);
  await db.runMigrations();
  return db;
}

export function kpiView(db: DataSource) {
  return kpiSourceName(db.options.type === 'postgres' ? db.options.schema : undefined);
}

export async function readKpiCase(db: DataSource, caseId: number) {
  const rows = await db.query<Record<string, unknown>[]>(
    `SELECT * FROM ${kpiView(db)} WHERE id_reclamo=$1`, [caseId]);
  return rows[0];
}

export function registerKpiCase(db: DataSource, type = RequestType.Complaint) {
  return new RequestsService(new DatabasePurchaseGateway(db), db).create({
    purchaseId: 10, purchaseItemIds: [30, 31], type, reason: 'Caso ficticio para medir el proceso',
  });
}
