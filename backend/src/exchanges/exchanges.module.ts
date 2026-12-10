
import { Module } from '@nestjs/common';

import {
  DatabaseInventoryStockGateway,
  InventoryStockGateway,
} from './inventory-stock.gateway';

import { ExchangesController } from './exchanges.controller';
import { ExchangesService } from './exchanges.service';

import {
  ExchangeRegistrationController,
} from './exchange-registration.controller';

import {
  ExchangeRegistrationService,
} from './exchange-registration.service';

@Module({
  controllers: [
    ExchangesController,
    ExchangeRegistrationController,
  ],
  providers: [
    ExchangesService,
    ExchangeRegistrationService,
    {
      provide: InventoryStockGateway,
      useClass: DatabaseInventoryStockGateway,
    },
  ],
})
export class ExchangesModule {}
