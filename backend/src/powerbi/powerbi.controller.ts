import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ALL_USER_ROLES } from '../auth/auth.types';
import { EmbedConfigDto } from './dto/embed-config.dto';
import { PowerBIService } from './powerbi.service';

@Controller('powerbi')
@UseGuards(AuthGuard, RolesGuard)
export class PowerBIController {
  constructor(private readonly powerBI: PowerBIService) {}

  @Get('postventa/embed-config')
  @Roles(...ALL_USER_ROLES)
  getEmbedConfig(): Promise<EmbedConfigDto> {
    return this.powerBI.getEmbedConfig();
  }
}
