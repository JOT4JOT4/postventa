import { HttpException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CreateExchangeDto } from './create-exchange.dto';
import { InventoryStockGateway } from './inventory-stock.gateway';
import { createExchangeRecord } from './exchange-create';
import { readExchangeRecords } from './exchange-consultation';

@Injectable()
export class ExchangeRegistrationService {
  constructor(private readonly db: DataSource, private readonly inventory: InventoryStockGateway) {}

  async create(caseId: number, input: CreateExchangeDto) {
    try {
      return await this.db.transaction('READ COMMITTED', manager =>
        createExchangeRecord(manager, this.inventory, caseId, input));
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException(
        'No fue posible registrar el cambio de producto. Inténtalo nuevamente más tarde.');
    }
  }

  async findByCase(caseId: number) {
    try {
      return await this.db.transaction('REPEATABLE READ', async manager => {
        await manager.query('SET TRANSACTION READ ONLY');
        return readExchangeRecords(manager, caseId);
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException('No fue posible consultar los cambios del caso.');
    }
  }
}
