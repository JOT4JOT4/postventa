import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ALL_USER_ROLES, MANAGER_ROLES } from '../auth/auth.types';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PositiveIdPipe } from '../positive-id.pipe';
import { CreateRefundDto } from './create-refund.dto';
import { FinanceCallbackGuard } from './finance-callback.guard';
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

  /**
   * Consulta de Finanzas (contrato de reembolsos v1): su puente HTTP la llama sin
   * credenciales y solo expone los campos del contrato. En el ERP queda en la red interna.
   */
  @Get('api/postventa/reembolsos/:id_reembolso')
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
  @Roles(...MANAGER_ROLES)
  create(@Param('id', PositiveIdPipe) id: number, @Body() input: CreateRefundDto) {
    return this.refunds.create(id, input);
  }

  @Post('postventa/solicitudes/:id/reembolsos/enviar-finanzas')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(...MANAGER_ROLES)
  resendToFinance(@Param('id', PositiveIdPipe) id: number) {
    return this.refunds.resendToFinance(id);
  }
}
