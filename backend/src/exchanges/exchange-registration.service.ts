
import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { DataSource } from 'typeorm';

import { CreateExchangeDto } from './create-exchange.dto';

import {
  InventoryStockGateway,
} from './inventory-stock.gateway';

import {
  readExchangeCase,
  readExchanges,
  readReceivedQuantity,
  readDispatchMovements,
} from './exchange-reader';

import {
  evaluateDispatchEvidence,
} from './exchange-dispatch.rules';

import {
  assertExchangeAllowed,
  assertReplacementAvailable,
} from './exchange-rules';

import { ExchangeRecord } from './exchange.types';

@Injectable()
export class ExchangeRegistrationService {

  constructor(
    private readonly db: DataSource,
    private readonly inventory: InventoryStockGateway,
  ) {}

  async create(
    caseId: number,
    input: CreateExchangeDto,
  ) {

    try {
      return await this.db.transaction(
        'READ COMMITTED',
        async manager => {

          // 1. Bloquear el caso durante la operación.
          const lockedCase = await manager.query(
            `SELECT id_reclamo
             FROM postventa.reclamo
             WHERE id_reclamo = $1
             FOR UPDATE`,
            [caseId],
          );

          if (!lockedCase.length) {
            throw new NotFoundException(
              'El caso indicado no existe.',
            );
          }

          // 2. Consultar el caso y su devolución.
          const context = await readExchangeCase(
            manager,
            caseId,
          );

          // 3. Consultar cambios anteriores.
          const existingExchanges = await readExchanges(
            manager,
            caseId,
          );

          // 4. Validar las condiciones del caso.
          assertExchangeAllowed(
            context,
            existingExchanges.length > 0,
          );

          // 5. Verificar recepción en Inventario.
          const receivedQuantity =
            await readReceivedQuantity(
              manager,
              context.returnId,
              context.originalProductId,
            );

          if (receivedQuantity !== context.quantity) {
            throw new ConflictException(
              'Inventario aún no confirma la recepción completa del producto original.',
            );
          }

          // 6. Consultar el producto de reemplazo.
          const replacement =
            await this.inventory.findAvailability(
              input.replacementProductId,
              manager,
            );

          if (!replacement) {
            throw new NotFoundException(
              'El producto de reemplazo no existe.',
            );
          }

          // 7. Validar disponibilidad.
          assertReplacementAvailable(
            replacement,
            context.quantity,
          );

          // 8. Registrar el cambio en Postventa.
          const rows: ExchangeRecord[] =
            await manager.query(
              `INSERT INTO postventa.cambio_producto (
                id_reclamo,
                id_producto_nuevo,
                justificacion
              )
              VALUES ($1, $2, $3)
              RETURNING
                id_cambio AS id,
                id_reclamo AS "caseId",
                id_producto_nuevo AS "replacementProductId",
                justificacion AS justification`,
              [
                caseId,
                input.replacementProductId,
                input.justification,
              ],
            );

          const exchange = rows[0];

          if (!exchange) {
            throw new Error(
              'No se recuperó el cambio registrado.',
            );
          }

          // 9. Devolver información del cambio.
          return {
            ...exchange,
            returnId: context.returnId,
            originalProductId: context.originalProductId,
            quantity: context.quantity,
            status: 'Pendiente de despacho' as const,
          };
        },
      );

    } catch (error) {

      if (error instanceof HttpException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        'No fue posible registrar el cambio de producto. Inténtalo nuevamente más tarde.',
      );
    }
  }

  
  async findByCase(caseId: number) {
    try {
      return await this.db.transaction(
        'REPEATABLE READ',
        async manager => {

          await manager.query(
            'SET TRANSACTION READ ONLY',
          );

          const context = await readExchangeCase(
            manager,
            caseId,
          );

          if (!context) {
            throw new NotFoundException(
              'El caso indicado no existe.',
            );
          }

          if (context.caseType !== 'Cambio') {
            throw new BadRequestException(
              'El caso indicado no es de tipo Cambio.',
            );
          }

          const exchanges = await readExchanges(
            manager,
            caseId,
          );

          if (exchanges.length === 0) {
            return [];
          }

          if (exchanges.length > 1) {
            throw new ConflictException(
              'El caso tiene varios cambios registrados. Se requiere revisión.',
            );
          }

          if (
            context.returnId === null ||
            context.originalProductId === null ||
            context.quantity === null ||
            !context.returnBelongsToCase ||
            !Number.isSafeInteger(context.quantity) ||
            context.quantity <= 0 ||
            !Number.isSafeInteger(context.purchaseId) ||
            context.purchaseId <= 0
          ) {
            throw new ConflictException(
              'El cambio tiene información incompleta en su devolución asociada.',
            );
          }

          const exchange = exchanges[0];

          if (
            exchange.replacementProductId === null ||
            !Number.isSafeInteger(
              exchange.replacementProductId,
            ) ||
            exchange.replacementProductId <= 0
          ) {
            throw new ConflictException(
              'El cambio no tiene un producto de reemplazo válido.',
            );
          }

          const movements = await readDispatchMovements(
            manager,
            context.returnId,
            context.purchaseId,
          );

          const dispatchEvidence =
            evaluateDispatchEvidence(
              movements,
              {
                returnId: context.returnId,
                orderId: context.purchaseId,
                productId: exchange.replacementProductId,
                quantity: context.quantity,
              },
            );

          return [{
            ...exchange,
            returnId: context.returnId,
            originalProductId: context.originalProductId,
            quantity: context.quantity,
            caseStatus: context.caseStatus,
            status: 'Despacho sin verificar' as const,
            dispatchEvidence,
          }];
        },
      );

    } catch (error) {

      if (error instanceof HttpException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        'No fue posible consultar los cambios del caso.',
      );
    }
  }

}
