import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Claims } from '../claims/entities/claims.entity';
import { ClaimStatus } from '../common/enums/claim-status.enum';
import { ClaimHistory } from './entities/claim-history.entity';

@Injectable()
export class ClaimHistoryService {
  constructor(
    @InjectRepository(ClaimHistory)
    private readonly historyRepo: Repository<ClaimHistory>,
  ) {}

  record(
    manager: EntityManager,
    claim: Claims,
    from: ClaimStatus | null,
    to: ClaimStatus,
    user: { id: string },
    note?: string,
  ) {
    const row = manager.create(ClaimHistory, {
      claim,
      fromStatus: from,
      toStatus: to,
      changedBy: { id: user.id },
      note: note ? note.slice(0, 500) : null,
    });
    return manager.save(row);
  }

  findForClaim(claimId: string) {
    return this.historyRepo.find({
      where: { claim: { id: claimId } },
      relations: { changedBy: true },
      select: {
        id: true,
        fromStatus: true,
        toStatus: true,
        note: true,
        changedAt: true,
        changedBy: { id: true, name: true, role: true },
      },
      order: { changedAt: 'ASC' },
    });
  }
}
