import { DataSource } from 'typeorm';
import { CasesService } from '../../src/cases/cases.service';
import { CaseStatus } from '../../src/cases/case.types';
import { RequestType } from '../../src/requests/request.types';
import { ReturnsService } from '../../src/returns/returns.service';
import { ExchangeRegistrationService } from '../../src/exchanges/exchange-registration.service';
import { DatabaseInventoryStockGateway } from '../../src/exchanges/inventory-stock.gateway';
import { databaseSuite, closeTestDatabase } from '../requests/database-fixture';
import { prepareKpiDatabase, registerKpiCase } from '../metrics/kpi-fixture';

databaseSuite('Cierre persistido de cambios y referencias de pedido', () => {
  let db: DataSource;
  let cases: CasesService;
  let id: number;
  let returnId: number;
  const previousFlag = process.env.POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED;
  beforeAll(async () => {
    db = await prepareKpiDatabase('exchange_closure'); cases = new CasesService(db);
    await db.query("ALTER TABLE inv_producto ADD COLUMN sku text DEFAULT 'PRUEBA', ADD COLUMN activo boolean DEFAULT true");
    await db.query(`CREATE TABLE inv_stock_bodega (id_producto integer, id_bodega integer,
      cantidad_disponible integer, cantidad_reservada integer)`);
    await db.query('INSERT INTO inv_stock_bodega VALUES (41,1,8,3)');
    id = (await registerKpiCase(db, RequestType.Exchange)).id;
    await cases.updateStatus(id, { status: CaseStatus.InReview });
    await cases.updateStatus(id, { status: CaseStatus.Approved });
    const returned = await new ReturnsService(db).create(id, { purchaseItemId: 30, quantity: 1,
      returnDate: '2026-12-10', reason: 'Cambio ficticio para comprobar el cierre' });
    returnId = returned.id;
  });
  afterAll(async () => {
    if (previousFlag === undefined) delete process.env.POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED;
    else process.env.POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED = previousFlag;
    await closeTestDatabase(db);
  });
  async function movement(type: string, orderId: number, productId: number) {
    const rows = await db.query(`INSERT INTO inv_movimiento (id_pedido,id_devolucion,tipo_operacion,estado)
      VALUES ($1,$2,$3,'COMPLETADO') RETURNING id_movimiento`, [orderId, returnId, type]);
    await db.query(`INSERT INTO inv_detalles_movimiento (id_movimiento,id_producto,id_bodega,cantidad)
      VALUES ($1,$2,1,1)`, [rows[0].id_movimiento, productId]);
  }
  it('rechaza cierre sin cambio, registra el reemplazo y exige despacho del pedido correcto', async () => {
    await expect(cases.updateStatus(id, { status: CaseStatus.Closed })).rejects.toThrow('registrar el cambio');
    await movement('DEVOLUCION', 100, 40);
    const exchanges = new ExchangeRegistrationService(db, new DatabaseInventoryStockGateway(db));
    await exchanges.create(id, { replacementProductId: 41, justification: 'Reemplazo ficticio' });
    await movement('EGRESO', 10, 41);
    process.env.POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED = 'true';
    await expect(cases.updateStatus(id, { status: CaseStatus.Closed })).rejects.toThrow('evidencia del despacho');
    expect((await exchanges.findByCase(id))[0].dispatchEvidence.status).toBe('Sin evidencia');
    await movement('EGRESO', 100, 41);
    delete process.env.POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED;
    await expect(cases.updateStatus(id, { status: CaseStatus.Closed })).rejects.toThrow('no ha sido confirmado');
    expect((await cases.findById(id)).status).toBe('Aprobado');
    process.env.POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED = 'true';
    await cases.updateStatus(id, { status: CaseStatus.Closed });
    expect((await cases.findById(id)).status).toBe('Cerrado');
  });
});
