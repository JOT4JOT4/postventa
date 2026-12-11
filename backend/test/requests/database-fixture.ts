import { BackfillInitialHistory1793088000000 } from '../../src/database/migrations/1793088000000-BackfillInitialHistory';
import { DataSource } from 'typeorm';
import { RequestEntity } from '../../src/requests/request.entity';
import { RequestItemEntity } from '../../src/requests/request-item.entity';
import { RequestRegistrationEntity } from '../../src/requests/request-registration.entity';
import { CaseResolutionEntity } from '../../src/cases/case-resolution.entity';
import { CaseHistoryEntity } from '../../src/cases/case-history.entity';
import { CreateRequests1792800000000 } from '../../src/database/migrations/1792800000000-CreateRequests';
import { AlignRegistrationSchema1792886400000 } from '../../src/database/migrations/1792886400000-AlignRegistrationSchema';
import { AddCaseManagement1793000000000 } from '../../src/database/migrations/1793000000000-AddCaseManagement';
import { CreateRefundRequests1794652800000 } from '../../src/database/migrations/1794652800000-CreateRefundRequests';
import { RefundEntity } from '../../src/refunds/refund.entity';
import { ReturnEntity } from '../../src/returns/return.entity';
import { CreateProductReturns1794652801000 } from '../../src/database/migrations/1794652801000-CreateProductReturns';
import { CreateKpiSource1796688000000 } from '../../src/database/migrations/1796688000000-CreateKpiSource';
import { EnableFinanceRefundResults1797000000000 } from '../../src/database/migrations/1797000000000-EnableFinanceRefundResults';
import { AddHistoryUser1797100000000 } from '../../src/database/migrations/1797100000000-AddHistoryUser';
import { CreateProductExchanges1797200000000 } from '../../src/database/migrations/1797200000000-CreateProductExchanges';
import { AlignErpSchemaNames1797300000000 } from '../../src/database/migrations/1797300000000-AlignErpSchemaNames';

export const databaseSuite = process.env.POSTVENTA_TEST_DATABASE_URL ? describe : describe.skip;

export async function openTestDatabase(prefix: string, through = Infinity): Promise<DataSource> {
  const url = process.env.POSTVENTA_TEST_DATABASE_URL;
  if (!url || !new URL(url).pathname.endsWith('_test')) {
    throw new Error('Utiliza exclusivamente una base cuyo nombre termine en _test.');
  }
  if (!['localhost', '127.0.0.1', '[::1]', 'database'].includes(new URL(url).hostname)) {
    throw new Error('Las pruebas de persistencia requieren PostgreSQL local y aislado.');
  }
  const schema = `${prefix}_${Date.now()}`;
  const db = new DataSource({
    type: 'postgres', url, schema, synchronize: false,
    entities: [RequestEntity, RequestRegistrationEntity, RequestItemEntity, CaseResolutionEntity,
      CaseHistoryEntity, RefundEntity, ReturnEntity],
    migrations: [CreateRequests1792800000000, AlignRegistrationSchema1792886400000,
      AddCaseManagement1793000000000, BackfillInitialHistory1793088000000,
      CreateRefundRequests1794652800000, CreateProductReturns1794652801000, CreateKpiSource1796688000000,
      EnableFinanceRefundResults1797000000000, AddHistoryUser1797100000000,
      CreateProductExchanges1797200000000, AlignErpSchemaNames1797300000000]
      .filter(migration => Number(migration.name.slice(-13)) <= through),
    extra: { options: `-c search_path=${schema}` },
  });
  await db.initialize();
  await db.query(`CREATE SCHEMA "${schema}"`);
  return db;
}

export async function closeTestDatabase(db?: DataSource): Promise<void> {
  if (db?.isInitialized && db.options.type === 'postgres') {
    await db.query(`DROP SCHEMA "${db.options.schema}" CASCADE`);
    await db.destroy();
  }
}
