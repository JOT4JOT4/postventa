import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CaseListFilters, CaseListQueryPipe } from './case-list-query';
import { ALL_USER_ROLES, UserRole } from '../auth/auth.types';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ResolveCaseDto } from './resolve-case.dto';
import { UpdateCaseStatusDto } from './update-case-status.dto';
import { CasesService } from './cases.service';
import { PositiveIdPipe } from '../positive-id.pipe';

@UseGuards(AuthGuard, RolesGuard)
@Controller('postventa/solicitudes')
export class CasesController {
  constructor(private readonly cases: CasesService) {}

  @Get()
  @Roles(...ALL_USER_ROLES)
  findAll(@Query(CaseListQueryPipe) filters: CaseListFilters) {
    return this.cases.findAll(filters);
  }

  @Get(':id')
  @Roles(...ALL_USER_ROLES)
  findOne(@Param('id', PositiveIdPipe) id: number) {
    return this.cases.findById(id);
  }

  @Patch(':id/estado')
  @HttpCode(200)
  @Roles(UserRole.Administrator, UserRole.Coordinator)
  updateStatus(
    @Param('id', PositiveIdPipe) id: number,
    @Body() dto: UpdateCaseStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.cases.updateStatus(id, dto, request.user);
  }

  @Post(':id/resolucion')
  @Roles(UserRole.Administrator, UserRole.Coordinator)
  resolve(
    @Param('id', PositiveIdPipe) id: number,
    @Body() dto: ResolveCaseDto,
  ) {
    return this.cases.resolve(id, dto);
  }

  @Get(':id/historial')
  @Roles(...ALL_USER_ROLES)
  getHistory(@Param('id', PositiveIdPipe) id: number) {
    return this.cases.getHistory(id);
  }
}
