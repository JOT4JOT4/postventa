import { DataSource, EntityManager } from 'typeorm';
import { ExchangeRegistrationService } from '../../src/exchanges/exchange-registration.service';
import { InventoryStockGateway } from '../../src/exchanges/inventory-stock.gateway';
import { ExchangeCaseContext } from '../../src/exchanges/exchange.types';

export function exchangeServiceFixture() {
  const query = jest.fn();
  const manager = { query } as unknown as EntityManager;
  const transaction = jest.fn(async (_level: string, action: (m: EntityManager) => unknown) => action(manager));
  const db = { transaction } as unknown as DataSource;
  const context: ExchangeCaseContext = { caseId: 15, caseType: 'Cambio', caseStatus: 'Aprobado',
    purchaseId: 25, orderId: 125, returnId: 30, purchaseItemId: 40, originalProductId: 1,
    quantity: 2, returnBelongsToCase: true };
  const product = { productId: 1, productName: 'Downtown', sku: '60380-1', active: true,
    warehouses: [{ warehouseId: 2, warehouseName: 'Bodega Coquimbo', warehouseAddress: 'Coquimbo',
      availableQuantity: 14, reservedQuantity: 0 }] };
  const inventory = { findAvailability: jest.fn().mockResolvedValue(product) };
  const service = new ExchangeRegistrationService(db, inventory as InventoryStockGateway);
  const input = { replacementProductId: 1, justification: 'Producto defectuoso' };
  const stored = { id: 8, caseId: 15, replacementProductId: 1, justification: input.justification };
  const movement = { movementId: 200, detailId: 500, returnId: 30, orderId: 125,
    employeeId: 10, productId: 1, warehouseId: 2, quantity: 2,
    registeredAt: new Date('2026-12-10T03:00:00Z') };
  function prepareCreate(overrides: Partial<ExchangeCaseContext> = {}) {
    query.mockResolvedValueOnce([{ id_reclamo: 15 }]).mockResolvedValueOnce([{ ...context, ...overrides }])
      .mockResolvedValueOnce([]).mockResolvedValueOnce([{ quantity: '2', positiveDetails: true }]);
  }
  function prepareRead(movements: unknown[] = [], overrides: Partial<ExchangeCaseContext> = {}) {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ ...context, ...overrides }])
      .mockResolvedValueOnce([stored]).mockResolvedValueOnce(movements);
  }
  function expectNoInsert() {
    expect(query.mock.calls.filter(([sql]) => String(sql).includes('INSERT INTO'))).toHaveLength(0);
  }
  return { query, manager, transaction, context, product, inventory, service, input,
    stored, movement, prepareCreate, prepareRead, expectNoInsert };
}
