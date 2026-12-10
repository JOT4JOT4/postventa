import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';

import { ALL_USER_ROLES } from '../auth/auth.types';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';

import { PositiveIdPipe } from '../positive-id.pipe';
import { ExchangesService } from './exchanges.service';

@Controller('postventa/productos')
export class ExchangesController {
  constructor(
    private readonly exchanges: ExchangesService,
  ) {}

  @Get(':id/disponibilidad')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(...ALL_USER_ROLES)
  findAvailability(
    @Param('id', PositiveIdPipe) id: number,
  ) {
    return this.exchanges.findAvailability(id);
  }
}
