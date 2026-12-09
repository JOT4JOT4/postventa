import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ALL_USER_ROLES, UserRole } from '../auth/auth.types';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PositiveIdPipe } from '../positive-id.pipe';
import { CreateReturnDto } from './create-return.dto';
import { ReturnsService } from './returns.service';

@Controller('postventa/solicitudes/:id/devoluciones')
export class ReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(...ALL_USER_ROLES)
  findForCase(@Param('id', PositiveIdPipe) id: number) {
    return this.returns.findForCase(id);
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.Administrator, UserRole.Coordinator)
  create(@Param('id', PositiveIdPipe) id: number, @Body() input: CreateReturnDto) {
    return this.returns.create(id, input);
  }
}
