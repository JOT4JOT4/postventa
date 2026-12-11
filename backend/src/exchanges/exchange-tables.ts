import { EntityManager } from 'typeorm';
import { RequestEntity } from '../requests/request.entity';
import { RequestRegistrationEntity } from '../requests/request-registration.entity';
import { RequestItemEntity } from '../requests/request-item.entity';
import { ReturnEntity } from '../returns/return.entity';
import { parseSchemaName } from '../database/schema-config';

export function exchangeTables(manager: EntityManager) {
  const connection = manager.connection;
  const quote = (schema: string, table: string) => `"${schema}"."${table}"`;
  const caseMetadata = connection?.getMetadata(RequestEntity);
  const schema = caseMetadata?.schema ?? 'public';
  const table = (entity: typeof RequestEntity | typeof RequestRegistrationEntity
    | typeof RequestItemEntity | typeof ReturnEntity, fallback: string) => {
    const metadata = connection?.getMetadata(entity);
    return quote(metadata?.schema ?? schema, metadata?.tableName ?? fallback);
  };
  const inventory = parseSchemaName(process.env.INVENTORY_SCHEMA, 'INVENTORY_SCHEMA') ?? schema;
  return { cases: table(RequestEntity, 'reclamo'), registrations: table(RequestRegistrationEntity, 'postventa_registro'),
    items: table(RequestItemEntity, 'postventa_registro_producto'), returns: table(ReturnEntity, 'devolucion'),
    exchanges: quote(schema, 'cambio_producto'), sales: quote(schema, 'venta'),
    movements: quote(inventory, 'inv_movimiento'), details: quote(inventory, 'inv_detalles_movimiento') };
}
