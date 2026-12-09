import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { PositiveIdPipe } from '../positive-id.pipe';
import { CreateRefundDto } from './create-refund.dto';
import { FinanceCallbackGuard } from './finance-callback.guard';
import { FinanceRefundNotificationDto } from './finance-refund-notification.dto';
import { RefundsService } from './refunds.service';

@Controller()
export class RefundsController {
  constructor(private readonly refunds: RefundsService) {}

  @Get('postventa/solicitudes/:id/reembolsos')
  findForCase(@Param('id', PositiveIdPipe) id: number) {
    return this.refunds.findForCase(id);
  }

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
  create(@Param('id', PositiveIdPipe) id: number, @Body() input: CreateRefundDto) {
    return this.refunds.create(id, input);
  }
}
