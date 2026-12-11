import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { RequestRegistrationEntity } from '../requests/request-registration.entity';
import { CaseStatus } from '../cases/case.types';
import { RequestType } from '../requests/request.types';
import { readExchangeRecords } from './exchange-consultation';
import { assertExchangeClosureAllowed } from './exchange-closure.rules';

export async function verifyExchangeCompletion(manager: EntityManager, caseId: number,
  currentStatus: CaseStatus, nextStatus: CaseStatus): Promise<void> {
  if (nextStatus !== CaseStatus.Closed) return;
  const registration = await manager.findOneBy(RequestRegistrationEntity, { requestId: caseId });
  if (registration?.type !== RequestType.Exchange) return;
  if (currentStatus !== CaseStatus.Approved) {
    throw new ConflictException('El caso de cambio debe estar aprobado antes de cerrarse.');
  }
  const exchanges = await readExchangeRecords(manager, caseId);
  assertExchangeClosureAllowed({ caseType: registration.type, currentStatus, nextStatus,
    exchangeCount: exchanges.length, dispatchEvidence: exchanges[0]?.dispatchEvidence ?? null,
    dispatchContractConfirmed: process.env.POSTVENTA_EXCHANGE_DISPATCH_CONFIRMED === 'true' });
}
