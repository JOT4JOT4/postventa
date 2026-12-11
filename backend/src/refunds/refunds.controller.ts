import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ALL_USER_ROLES, UserRole } from '../auth/auth.types';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PositiveIdPipe } from '../positive-id.pipe';
import { CreateRefundDto } from './create-refund.dto';
import { FinanceCallbackGuard } from './finance-callback.guard';
import { FinanceReadGuard } from './finance-read.guard';
import { FinanceRefundNotificationDto } from './finance-refund-notification.dto';
import { RefundsService } from './refunds.service';

@Controller()
export class RefundsController {
  constructor(private readonly refunds: RefundsService) {}

  @Get('postventa/solicitudes/:id/reembolsos')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(...ALL_USER_ROLES)
  findForCase(@Param('id', PositiveIdPipe) id: number) {
    return this.refunds.findForCase(id);
  }

  @Get('api/postventa/reembolsos/:id_reembolso')
  @UseGuards(FinanceReadGuard)
  findById(@Param('id_reembolso', PositiveIdPipe) id: number) {
    return this.refunds.findById(id);
  }

  @Post('api/postventa/reembolsos/:id_reembolso/notificacion-finanzas')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FinanceCallbackGuard)
  receiveFinanceNotification(
    @Param('id_reembolso', PositiveIdPipe) id: number,
    @Body() input: FinanceRefundNotificationDto,
  ) {
    return this.refunds.receiveFinanceNotification(id, input);
  }

  @Post('postventa/solicitudes/:id/reembolsos')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.Administrator, UserRole.Coordinator)
  create(@Param('id', PositiveIdPipe) id: number, @Body() input: CreateRefundDto) {
    return this.refunds.create(id, input);
  }
}
