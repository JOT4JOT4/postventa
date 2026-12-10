
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  ValidationPipe,
} from '@nestjs/common';

import { PositiveIdPipe } from '../positive-id.pipe';

import {
  CreateExchangeDto,
} from './create-exchange.dto';

import {
  ExchangeRegistrationService,
} from './exchange-registration.service';

@Controller('postventa/casos')
export class ExchangeRegistrationController {

  constructor(
    private readonly registration: ExchangeRegistrationService,
  ) {}

  @Post(':id/cambios')
  create(
    @Param('id', PositiveIdPipe) caseId: number,

    @Body(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    input: CreateExchangeDto,
  ) {
    return this.registration.create(
      caseId,
      input,
    );
  }

  @Get(':id/cambios')
  findByCase(
    @Param('id', PositiveIdPipe) caseId: number,
  ) {
    return this.registration.findByCase(caseId);
  }
}
