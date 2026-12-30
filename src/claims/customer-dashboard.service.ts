import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, MoreThanOrEqual, Repository } from 'typeorm';
import { daysFromToday, today } from '../common/date.util';
import { ClaimStatus } from '../common/enums/claim-status.enum';
import { WarrantyStatus } from '../common/enums/warranty-status.enum';
import { Warranties } from '../warranties/entities/warranties.entity';
import { Claims } from './entities/claims.entity';

// Je claim gulo ekhono cholche (resolved, rejected, cancelled na)
const OPEN_CLAIM_STATUSES = [
  ClaimStatus.PENDING,
  ClaimStatus.APPROVED,
  ClaimStatus.IN_REPAIR,
];

@Injectable()
export class CustomerDashboardService {
  constructor(
    @InjectRepository(Warranties)
    private readonly warrantiesRepo: Repository<Warranties>,
    @InjectRepository(Claims)
    private readonly claimsRepo: Repository<Claims>,
  ) {}

  // GET /dashboard/customer: shudhu login kora customer er nijer tothyo
  async customer(customerId: string) {
    const customer = { id: customerId };

    const [activeWarranties, expiringSoon, openClaims, latestClaims] =
      await Promise.all([
        // ACTIVE warranty, expire hoyni
        this.warrantiesRepo.count({
          where: {
            customer,
            isActive: true,
            status: WarrantyStatus.ACTIVE,
            expiryDate: MoreThanOrEqual(today()),
          },
        }),
        // ager 30 dine expire hobe
        this.warrantiesRepo.count({
          where: {
            customer,
            isActive: true,
            status: WarrantyStatus.ACTIVE,
            expiryDate: Between(today(), daysFromToday(30)),
          },
        }),
        this.claimsRepo.count({
          where: { warranty: { customer }, status: In(OPEN_CLAIM_STATUSES) },
        }),
        // shesh 5 ta claim
        this.claimsRepo.find({
          where: { warranty: { customer } },
          relations: { warranty: true },
          select: {
            id: true,
            issueDescription: true,
            status: true,
            createdAt: true,
            warranty: { id: true, serialNumber: true },
          },
          order: { createdAt: 'DESC' },
          take: 5,
        }),
      ]);

    return { activeWarranties, expiringSoon, openClaims, latestClaims };
  }
}
