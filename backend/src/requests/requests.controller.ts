import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ALL_USER_ROLES } from '../auth/auth.types';
import { Roles } from '../auth/roles.decorator';
import { CreateRequestDto } from './create-request.dto';
import { RequestsService } from './requests.service';
import { PositiveIdPipe } from '../positive-id.pipe';

@UseGuards(AuthGuard, RolesGuard)
@Controller('postventa')
export class RequestsController {
  constructor(private readonly requests: RequestsService) {}

  @Get('compras/:id')
  @Roles(...ALL_USER_ROLES)
  purchaseContext(@Param('id', PositiveIdPipe) id: number) {
    return this.requests.purchaseContext(id);
  }

  @Post('solicitudes')
  @Roles(...ALL_USER_ROLES)
  create(@Body() input: CreateRequestDto, @Req() request: AuthenticatedRequest) {
    return this.requests.create(input, request.user);
  }
}
