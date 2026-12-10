

import {
  Controller,
  Get,
  Param,
} from '@nestjs/common';

import { PositiveIdPipe } from '../positive-id.pipe';
import { ExchangesService } from './exchanges.service';

@Controller('postventa/productos')
export class ExchangesController {
  constructor(
    private readonly exchanges: ExchangesService,
  ) {}

  @Get(':id/disponibilidad')
  findAvailability(
    @Param('id', PositiveIdPipe) id: number,
  ) {
    return this.exchanges.findAvailability(id);
  }
}
