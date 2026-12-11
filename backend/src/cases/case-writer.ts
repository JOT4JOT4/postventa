import {
  BadRequestException, ConflictException, ForbiddenException, HttpException, NotFoundException, ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuthenticatedUser } from '../auth/auth.types';
import { RequestEntity } from '../requests/request.entity';
import { CaseHistoryEntity } from './case-history.entity';
import { CaseResolutionEntity } from './case-resolution.entity';
import { MANAGER_ROLES, UserRole } from '../auth/auth.types';
import { CaseStatus, TERMINAL_STATUSES } from './case.types';
import { UpdateCaseStatusDto } from './update-case-status.dto';
import { ResolveCaseDto } from './resolve-case.dto';
import { loadCaseDetail } from './case-detail';
import { validateCaseUpdate } from './case-rules';
import { verifyExchangeCompletion } from '../exchanges/exchange-completion';

export class CaseWriter {
  constructor(private readonly db: DataSource) {}

  private async lockCase(manager: EntityManager, id: number) {
    const row = await manager.findOne(RequestEntity, {
      where: { id }, lock: { mode: 'pessimistic_write' },
    });
    if (!row) throw new NotFoundException('El caso indicado no existe.');
    return row;
  }

  /** HU-15: `user` viene de la sesión (request.user), nunca del cuerpo de la petición. */
  async updateStatus(id: number, dto: UpdateCaseStatusDto, user?: AuthenticatedUser) {
    try {
      return await this.db.transaction(async manager => {
        const row = await this.lockCase(manager, id);
        const previous = row.status as CaseStatus;
        if (
          user?.roles?.includes(UserRole.Analyst)
          && !user.roles.some(role => MANAGER_ROLES.includes(role))
          && dto.status !== CaseStatus.InReview
        ) {
          throw new ForbiddenException('El rol Analista puede derivar casos a revisión, pero no aprobar, rechazar ni cerrar.');
        }
        validateCaseUpdate(previous, dto.status, dto.note);
        await verifyExchangeCompletion(manager, id, previous, dto.status);
        row.status = dto.status;
        if (dto.description !== undefined) row.description = dto.description;
        if (dto.reason !== undefined) row.reason = dto.reason;
        await manager.save(RequestEntity, row);
        if (previous !== dto.status) {
          await manager.createQueryBuilder().insert().into(CaseHistoryEntity).values({
            caseId: id, previousStatus: previous, newStatus: dto.status,
            note: dto.note?.trim() ?? null, changedAt: () => 'clock_timestamp()',
            userId: user?.id ?? null, userName: user?.name ?? null,
          }).execute();
        }
        return loadCaseDetail(manager, id);
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException('No fue posible actualizar el caso. Inténtalo nuevamente más tarde.');
    }
  }

  async resolve(id: number, dto: ResolveCaseDto) {
    try {
      return await this.db.transaction(async manager => {
        const row = await this.lockCase(manager, id);
        if (!TERMINAL_STATUSES.includes(row.status as CaseStatus)) {
          throw new BadRequestException('Solo se puede registrar la resolución cuando el caso está en estado "Rechazado" o "Cerrado".');
        }
        if (await manager.exists(CaseResolutionEntity, { where: { caseId: id } })) {
          throw new ConflictException('El caso ya tiene una resolución registrada.');
        }
        await manager.createQueryBuilder().insert().into(CaseResolutionEntity).values({
          caseId: id, resolution: dto.resolution, resolvedAt: () => 'clock_timestamp()',
        }).execute();
        const resolution = await manager.findOneByOrFail(CaseResolutionEntity, { caseId: id });
        return { caseId: id, resolution: resolution.resolution, resolvedAt: resolution.resolvedAt };
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException('No fue posible registrar la resolución. Inténtalo nuevamente más tarde.');
    }
  }
}
