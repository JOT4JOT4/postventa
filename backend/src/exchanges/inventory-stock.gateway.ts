
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  parseSchemaName,
  qualifyTable,
} from '../database/schema-config';

export interface WarehouseStock {
  warehouseId: number;
  warehouseName: string;
  warehouseAddress: string;
  availableQuantity: number;
  reservedQuantity: number;
}

export interface ProductAvailability {
  productId: number;
  productName: string;
  sku: string;
  active: boolean;
  warehouses: WarehouseStock[];
}

export abstract class InventoryStockGateway {
  abstract findAvailability(
    productId: number,
    manager?: EntityManager,
  ): Promise<ProductAvailability | null>;
}

interface RawStockRow {
  productId: number;
  productName: string;
  sku: string;
  active: boolean;
  warehouseId: number | null;
  warehouseName: string | null;
  warehouseAddress: string | null;
  availableQuantity: number | null;
  reservedQuantity: number | null;
}

@Injectable()
export class DatabaseInventoryStockGateway
  extends InventoryStockGateway {

  private readonly schema: string | undefined;

  constructor(private readonly db: DataSource) {
    super();

    this.schema = parseSchemaName(
      process.env.INVENTORY_SCHEMA,
      'INVENTORY_SCHEMA',
    );
  }

  async findAvailability(
    productId: number,
    manager?: EntityManager,
  ): Promise<ProductAvailability | null> {

    const runner = manager ?? this.db.manager;

    const products = qualifyTable(
      'inv_producto',
      this.schema,
    );

    const stock = qualifyTable(
      'inv_stock_bodega',
      this.schema,
    );

    const warehouses = qualifyTable(
      'inv_bodegas',
      this.schema,
    );

    const rows: RawStockRow[] = await runner.query(
      `SELECT
        p.id_producto AS "productId",
        p.nombre_set AS "productName",
        p.sku AS sku,
        p.activo AS active,
        b.id_bodega AS "warehouseId",
        b.nombre_bodega AS "warehouseName",
        b.ubicacion_fisica AS "warehouseAddress",
        s.cantidad_disponible AS "availableQuantity",
        s.cantidad_reservada AS "reservedQuantity"
      FROM ${products} p
      LEFT JOIN ${stock} s
        ON s.id_producto = p.id_producto
      LEFT JOIN ${warehouses} b
        ON b.id_bodega = s.id_bodega
      WHERE p.id_producto = $1
      ORDER BY b.id_bodega ASC`,
      [productId],
    );

    if (!rows.length) {
      return null;
    }

    const product = rows[0];

    const warehouseStock: WarehouseStock[] = [];

    for (const row of rows) {
      if (row.warehouseId === null) {
        continue;
      }

      warehouseStock.push({
        warehouseId: Number(row.warehouseId),
        warehouseName: row.warehouseName ?? '',
        warehouseAddress: row.warehouseAddress ?? '',
        availableQuantity: Number(
          row.availableQuantity ?? 0,
        ),
        reservedQuantity: Number(
          row.reservedQuantity ?? 0,
        ),
      });
    }

    return {
      productId: Number(product.productId),
      productName: product.productName,
      sku: product.sku,
      active: product.active,
      warehouses: warehouseStock,
    };
  }
}
