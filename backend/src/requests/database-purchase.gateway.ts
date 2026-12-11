import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Purchase, PurchaseGateway } from './request.types';

@Injectable()
export class DatabasePurchaseGateway extends PurchaseGateway {
  constructor(private readonly dataSource: DataSource) { super(); }

  async findById(id: number, transaction?: EntityManager): Promise<Purchase | null> {
    const manager = transaction ?? this.dataSource.manager;
    try {
      const sales: { id: number; orderId: number; customerId: number; customerName: string }[] =
        await manager.query(`
          SELECT c.id_compra AS id, c.id_pedido AS "orderId",
                 c.id_cliente AS "customerId", c.nombre_cliente AS "customerName"
          FROM erp_compra c
          WHERE c.id_compra = $1
          ${transaction ? 'FOR SHARE OF c' : ''}
        `, [id]);
      if (!sales.length) return null;
      const sale = sales[0];
      const items: Purchase['items'] = await manager.query(`
        SELECT l.id_detalle_ped AS id, l.id_producto AS "productId",
               l.nombre_producto AS "productName"
        FROM erp_compra_linea l
        WHERE l.id_pedido = $1
        ORDER BY l.id_detalle_ped
        ${transaction ? 'FOR SHARE OF l' : ''}
      `, [sale.orderId]);
      return { id: sale.id, customer: { id: sale.customerId, name: sale.customerName }, items };
    } catch {
      throw new ServiceUnavailableException(
        'No fue posible consultar la compra. Verifica la disponibilidad de los datos compartidos del ERP.',
      );
    }
  }
}
