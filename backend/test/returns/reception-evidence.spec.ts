import { summarizeReception } from '../../src/returns/inventory-return.gateway';

const receipt = { operationType: 'DEVOLUCION', recordedAt: '2026-12-10T10:00:00Z',
  warehouseId: 1, warehouseName: 'Bodega ficticia', quantity: 1 };

describe('Evidencia de recepción de Inventario', () => {
  it('no interpreta un egreso ni un ajuste aislado como recepción', () => {
    for (const operationType of ['EGRESO', 'AJUSTE']) {
      expect(summarizeReception([{ ...receipt, operationType }]).status).toBe('Pendiente de recepción');
    }
  });
  it('suma detalles de devolución sin descontar el ajuste por daño', () => {
    expect(summarizeReception([receipt, { ...receipt, quantity: 2 },
      { ...receipt, operationType: 'AJUSTE', quantity: -3 }]))
      .toMatchObject({ quantity: 3, status: 'Recibida con daño' });
  });
  it('no confirma cantidades inválidas', () => {
    expect(summarizeReception([{ ...receipt, quantity: -1 }]).status).toBe('Pendiente de recepción');
  });
});
