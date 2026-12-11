import {
  BadRequestException, ConflictException, HttpException, Injectable,
  NotFoundException, ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RequestEntity } from '../requests/request.entity';
import { RequestRegistrationEntity } from '../requests/request-registration.entity';
import { RequestType } from '../requests/request.types';
import { assertRefundAllowedForType } from '../cases/case-actions';
import { CaseStatus } from '../cases/case.types';
import { ReturnEntity } from '../returns/return.entity';
import { CreateRefundDto } from './create-refund.dto';
import { RefundEntity } from './refund.entity';
import { readRefundById, readRefunds } from './refund-reader';
import { FinanceRefundPublisher } from './finance-refund.publisher';

@Injectable()
export class RefundsService {
  constructor(private readonly db: DataSource, private readonly finance: FinanceRefundPublisher) {}

  private async operation<T>(action: () => Promise<T>): Promise<T> {
    try { return await action(); }
    catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException('No fue posible acceder a los reembolsos. Inténtalo nuevamente más tarde.');
    }
  }

  findForCase(caseId: number) {
    return this.operation(async () => {
      if (!await this.db.manager.exists(RequestEntity, { where: { id: caseId } })) {
        throw new NotFoundException('El caso indicado no existe.');
      }
      return readRefunds(this.db.manager, caseId);
    });
  }

  findById(refundId: number) {
    return this.operation(async () => {
      const refund = await readRefundById(this.db.manager, refundId);
      if (!refund) throw new NotFoundException('El reembolso indicado no existe.');
      return refund;
    });
  }

  receiveFinanceNotification(refundId: number, input: { estado: 'aprobado' | 'rechazado';
    id_operacion_finanzas: string; detalle?: string }) {
    return this.operation(() => this.db.transaction(async manager => {
      const refund = await manager.findOne(RefundEntity, {
        where: { id: refundId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!refund) throw new NotFoundException('El reembolso indicado no existe.');

      const status = input.estado === 'aprobado' ? 'Aprobado' : 'Rechazado';
      if (refund.status !== 'Pendiente') {
        if (refund.status === status && refund.financeOperationId === input.id_operacion_finanzas
          && refund.financeDetail === (input.detalle ?? null)) {
          return { id_reembolso: refund.id, estado: refund.status, id_operacion_finanzas: refund.financeOperationId };
        }
        throw new ConflictException('El reembolso ya tiene un resultado financiero distinto.');
      }

      refund.status = status;
      refund.financeOperationId = input.id_operacion_finanzas;
      refund.financeDetail = input.detalle ?? null;
      await manager.save(RefundEntity, refund);
      return { id_reembolso: refund.id, estado: refund.status, id_operacion_finanzas: refund.financeOperationId };
    }));
  }

  /** Registra la solicitud y, después de confirmarla, la informa a Finanzas. */
  async create(caseId: number, input: CreateRefundDto) {
    const refund = await this.register(caseId, input);
    const envioFinanzas = await this.finance.publish(refund);
    return { ...refund, envioFinanzas };
  }

  /** Reenvía a Finanzas la solicitud de un caso; el sobre es idéntico al original. */
  resendToFinance(caseId: number) {
    return this.operation(async () => {
      const [refund] = await readRefunds(this.db.manager, caseId);
      if (!refund) throw new NotFoundException('El caso no tiene una solicitud de reembolso.');
      if (refund.status !== 'Pendiente') {
        throw new ConflictException('Finanzas ya informó un resultado para este reembolso.');
      }
      return { ...refund, envioFinanzas: await this.finance.publish(refund) };
    });
  }

  private register(caseId: number, input: CreateRefundDto) {
    return this.operation(() => this.db.transaction(async manager => {
      const caseRecord = await manager.findOne(RequestEntity, {
        where: { id: caseId }, lock: { mode: 'pessimistic_write' },
      });
      if (!caseRecord) throw new NotFoundException('El caso indicado no existe.');
      if (caseRecord.status !== CaseStatus.Approved) {
        throw new BadRequestException('Solo se puede solicitar un reembolso para un caso aprobado.');
      }
      const registration = await manager.findOne(RequestRegistrationEntity, { where: { requestId: caseId } });
      const hasReturn = registration?.type === RequestType.Return
        ? await manager.exists(ReturnEntity, { where: { caseId } })
        : false;
      assertRefundAllowedForType(registration?.type ?? null, hasReturn);
      if (await manager.exists(RefundEntity, { where: { caseId } })) {
        throw new ConflictException('El caso ya tiene una solicitud de reembolso registrada.');
      }
      await manager.save(RefundEntity, manager.create(RefundEntity, { caseId, amount: input.amount }));
      return (await readRefunds(manager, caseId))[0];
    }));
  }
}
