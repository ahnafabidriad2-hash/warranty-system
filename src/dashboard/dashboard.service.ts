import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, MoreThanOrEqual, Not, Repository } from 'typeorm';
import { Claims } from '../claims/entities/claims.entity';
import { today } from '../common/date.util';
import { ClaimStatus } from '../common/enums/claim-status.enum';
import { RepairStatus } from '../common/enums/repair-status.enum';
import { Role } from '../common/enums/role.enum';
import { WarrantyStatus } from '../common/enums/warranty-status.enum';
import { Parts } from '../parts/entities/parts.entity';
import { Repairs } from '../repairs/entities/repairs.entity';
import { Users } from '../users/entities/users.entity';
import { Warranties } from '../warranties/entities/warranties.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Users)
    private readonly usersRepo: Repository<Users>,
    @InjectRepository(Warranties)
    private readonly warrantiesRepo: Repository<Warranties>,
    @InjectRepository(Claims)
    private readonly claimsRepo: Repository<Claims>,
    @InjectRepository(Repairs)
    private readonly repairsRepo: Repository<Repairs>,
    @InjectRepository(Parts)
    private readonly partsRepo: Repository<Parts>,
  ) {}

  // GET /dashboard/admin
  async admin() {
    const [
      usersPerRole,
      activeWarranties,
      pendingClaims,
      openRepairs,
      overdueRepairs,
      lowStockParts,
    ] = await Promise.all([
      this.countUsersPerRole(),
      this.warrantiesRepo.count({
        where: {
          isActive: true,
          status: WarrantyStatus.ACTIVE,
          expiryDate: MoreThanOrEqual(today()),
        },
      }),
      this.claimsRepo.count({ where: { status: ClaimStatus.PENDING } }),
      this.repairsRepo.count({
        where: { status: Not(RepairStatus.COMPLETED) },
      }),
      this.repairsRepo.count({
        where: {
          status: Not(RepairStatus.COMPLETED),
          dueDate: LessThan(today()),
        },
      }),
      this.partsRepo
        .createQueryBuilder('part')
        .where('part.stock < part.minStock')
        .getCount(),
    ]);

    return {
      usersPerRole,
      activeWarranties,
      pendingClaims,
      openRepairs,
      overdueRepairs,
      lowStockParts,
    };
  }

  // GET /dashboard/technician: only the logged in technician's repairs
  async technician(technicianId: string) {
    const technician = { id: technicianId };
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [assigned, inProgress, overdue, completedThisMonth] =
      await Promise.all([
        this.repairsRepo.count({
          where: { technician, status: RepairStatus.ASSIGNED },
        }),
        this.repairsRepo.count({
          where: { technician, status: RepairStatus.IN_PROGRESS },
        }),
        this.repairsRepo.count({
          where: {
            technician,
            status: Not(RepairStatus.COMPLETED),
            dueDate: LessThan(today()),
          },
        }),
        this.repairsRepo.count({
          where: {
            technician,
            status: RepairStatus.COMPLETED,
            completedAt: MoreThanOrEqual(monthStart),
          },
        }),
      ]);

    return { assigned, inProgress, overdue, completedThisMonth };
  }

  // active users only; a role with no users is still listed, with 0
  private async countUsersPerRole() {
    const rows = await this.usersRepo
      .createQueryBuilder('user')
      .select('user.role', 'role')
      .addSelect('COUNT(*)', 'count')
      .where('user.isActive = true')
      .groupBy('user.role')
      .getRawMany<{ role: Role; count: string }>();

    return Object.fromEntries(
      Object.values(Role).map((role) => [
        role,
        Number(rows.find((row) => row.role === role)?.count ?? 0),
      ]),
    );
  }
}
