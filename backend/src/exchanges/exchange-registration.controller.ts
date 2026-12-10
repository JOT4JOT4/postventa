
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';

import {
  ALL_USER_ROLES,
  UserRole,
} from '../auth/auth.types';

import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';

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
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.Administrator, UserRole.Coordinator)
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
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(...ALL_USER_ROLES)
  findByCase(
    @Param('id', PositiveIdPipe) caseId: number,
  ) {
    return this.registration.findByCase(caseId);
  }
}
