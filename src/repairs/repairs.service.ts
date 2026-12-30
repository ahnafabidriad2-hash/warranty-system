import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Repairs } from './entities/repairs.entity';
import { RepairParts } from './entities/repair-parts.entity';
import { Claims } from '../claims/entities/claims.entity';
import { Users } from '../users/entities/users.entity';
import { Parts } from '../parts/entities/parts.entity';
import { CreateRepairDto } from './dto/create-repair.dto';
import { UpdateRepairDto } from './dto/update-repair.dto';
import { CompleteRepairDto } from './dto/complete-repair.dto';
import { RepairQueryDto } from './dto/repair-query.dto';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { daysFromToday, today } from '../common/date.util';
import { ClaimStatus } from '../common/enums/claim-status.enum';
import { NotificationType } from '../common/enums/notification-type.enum';
import { RepairStatus } from '../common/enums/repair-status.enum';
import { Role } from '../common/enums/role.enum';
import { ClaimHistoryService } from '../claim-history/claim-history.service';
import { NotificationsService } from '../notifications/notifications.service';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';

// a new repair is due this many days after it is created
const DEFAULT_REPAIR_DAYS = 7;

@Injectable()
export class RepairsService {
  private readonly logger = new Logger(RepairsService.name);

  constructor(
    @InjectRepository(Repairs)
    private readonly repairsRepo: Repository<Repairs>,
    @InjectRepository(Claims)
    private readonly claimsRepo: Repository<Claims>,
    @InjectRepository(Users)
    private readonly usersRepo: Repository<Users>,
    // DataSource holo pura database connection. Transaction shuru korte eta lage.
    private readonly dataSource: DataSource,
    private readonly notificationsService: NotificationsService,
    private readonly claimHistoryService: ClaimHistoryService,
  ) {}

  // GET /repairs?page=1&limit=10&overdue=true&status=&technicianId=
  async findAll(query: RepairQueryDto) {
    const qb = this.repairsRepo
      .createQueryBuilder('repair')
      .leftJoinAndSelect('repair.claim', 'claim')
      .leftJoinAndSelect('repair.technician', 'technician')
      .orderBy('repair.createdAt', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);

    if (query.status) {
      qb.andWhere('repair.status = :status', { status: query.status });
    }
    if (query.technicianId) {
      qb.andWhere('technician.id = :technicianId', {
        technicianId: query.technicianId,
      });
    }
    // overdue = not COMPLETED and dueDate before today
    if (query.overdue === true) {
      qb.andWhere('repair.status != :done AND repair.dueDate < :today', {
        done: RepairStatus.COMPLETED,
        today: today(),
      });
    } else if (query.overdue === false) {
      qb.andWhere(
        '(repair.status = :done OR repair.dueDate IS NULL OR repair.dueDate >= :today)',
        { done: RepairStatus.COMPLETED, today: today() },
      );
    }

    const [items, total] = await qb.getManyAndCount();
    return paginate(items, total, query);
  }

  // GET /repairs/mine (Customer)
  // Technician notes and staff details are left out on purpose.
  // feedback is null until the customer has given it.
  async findForCustomer(customerId: string, query: PaginationDto) {
    const [items, total] = await this.repairsRepo.findAndCount({
      select: {
        id: true,
        status: true,
        dueDate: true,
        completedAt: true,
        createdAt: true,
        claim: { id: true, issueDescription: true, status: true },
        feedback: { id: true, rating: true },
      },
      relations: { claim: true, feedback: true },
      where: { claim: { warranty: { customer: { id: customerId } } } },
      order: { createdAt: 'DESC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return paginate(items, total, query);
  }

  // GET /repairs/:id
  async findOne(id: string) {
    const repair = await this.repairsRepo.findOne({
      where: { id },
      relations: {
        // the technician must see which product to repair
        claim: { warranty: { product: true } },
        technician: true,
        repairParts: { part: true },
      },
    });
    if (!repair) {
      throw new NotFoundException('Repair ' + id + ' not found');
    }
    return repair;
  }

  // POST /repairs (Admin), also called by ClaimsService for PATCH /claims/:id/assign.
  // ClaimsService writes its own timeline row, so it does not pass a user.
  async create(dto: CreateRepairDto, user?: AuthenticatedUser) {
    // 1. the claim must exist
    const claim = await this.claimsRepo.findOne({ where: { id: dto.claimId } });
    if (!claim) {
      throw new NotFoundException('Claim ' + dto.claimId + ' not found');
    }

    // 2. one claim can have only one repair (before the status check, so 409)
    const existing = await this.repairsRepo.findOne({
      where: { claim: { id: dto.claimId } },
    });
    if (existing) {
      throw new ConflictException('This claim already has a repair');
    }

    // 3. the claim must be APPROVED
    if (claim.status !== ClaimStatus.APPROVED) {
      throw new BadRequestException(
        'Only an APPROVED claim can get a repair (this one is ' +
          claim.status +
          ')',
      );
    }

    // 4. the technician must exist, be active and have the TECHNICIAN role
    const technician = await this.findTechnician(dto.technicianId);

    // 5. save the repair, then move the claim to IN_REPAIR
    const repair = this.repairsRepo.create({
      claim,
      technician,
      notes: dto.notes ?? null,
      status: RepairStatus.ASSIGNED,
      dueDate: daysFromToday(DEFAULT_REPAIR_DAYS),
    });
    const saved = await this.repairsRepo.save(repair);

    claim.status = ClaimStatus.IN_REPAIR;
    await this.claimsRepo.save(claim);

    if (user) {
      await this.claimHistoryService.record(
        this.dataSource.manager,
        claim,
        ClaimStatus.APPROVED,
        ClaimStatus.IN_REPAIR,
        user,
        'Technician assigned',
      );
    }

    return this.findOne(saved.id);
  }

  // PATCH /repairs/:id
  async update(id: string, dto: UpdateRepairDto, user: AuthenticatedUser) {
    const repair = await this.findOne(id);

    // technician shudhu nijer repair bodlate pare
    if (user.role === Role.TECHNICIAN && repair.technician.id !== user.id) {
      throw new ForbiddenException('This repair is assigned to another technician');
    }
    // technician bodlano shudhu Admin er kaj
    if (user.role === Role.TECHNICIAN && dto.technicianId) {
      throw new ForbiddenException('Only an admin can change the technician');
    }
    // due date o shudhu Admin bodlate pare
    if (user.role === Role.TECHNICIAN && dto.dueDate) {
      throw new ForbiddenException('Only an admin can change the due date');
    }

    if (repair.status === RepairStatus.COMPLETED) {
      throw new BadRequestException('A completed repair cannot be changed');
    }

    if (dto.technicianId) {
      repair.technician = await this.findTechnician(dto.technicianId);
    }
    if (dto.notes !== undefined) {
      repair.notes = dto.notes;
    }
    if (dto.dueDate) {
      repair.dueDate = dto.dueDate;
    }
    if (dto.status) {
      repair.status = dto.status;
    }

    await this.repairsRepo.save(repair);
    return this.findOne(id);
  }

  // POST /repairs/:id/complete  (THE TRANSACTION)
  async complete(id: string, dto: CompleteRepairDto, user: AuthenticatedUser) {
    // dataSource.transaction(...) er bhitorer shob kaj ekta packet.
    // Bhitore kothao throw hole MySQL shob change ferot dey (rollback).
    await this.dataSource.transaction(async (manager) => {
      // Bhitore this.repairsRepo na, shudhu "manager" use korte hobe.

      // 1. repair ache?
      const repair = await manager.findOne(Repairs, {
        where: { id },
        relations: { claim: true, technician: true },
      });
      if (!repair) {
        throw new NotFoundException('Repair ' + id + ' not found');
      }

      // 2. shudhu je technician ke assign kora, se-i complete korte pare
      if (repair.technician.id !== user.id) {
        throw new ForbiddenException('This repair is assigned to another technician');
      }

      // 3. already complete?
      if (repair.status === RepairStatus.COMPLETED) {
        throw new BadRequestException('This repair is already completed');
      }

      // 4. claim IN_REPAIR e thakte hobe
      if (repair.claim.status !== ClaimStatus.IN_REPAIR) {
        throw new BadRequestException(
          'The claim must be IN_REPAIR (this one is ' + repair.claim.status + ')',
        );
      }

      // 5. protiti part: ache kina, stock ache kina, stock komao, usage save
      for (const item of dto.parts) {
        const part = await manager.findOne(Parts, { where: { id: item.partId } });
        if (!part) {
          throw new NotFoundException('Part ' + item.partId + ' not found');
        }
        if (part.stock < item.quantity) {
          // ei throw e ROLLBACK hoy: ager part er stock kome thakle o ferot ashe
          throw new BadRequestException(
            'Not enough stock for ' +
              part.name +
              ' (have ' +
              part.stock +
              ', need ' +
              item.quantity +
              ')',
          );
        }

        part.stock = part.stock - item.quantity;
        await manager.save(part);

        const used = manager.create(RepairParts, {
          repair,
          part,
          quantity: item.quantity,
        });
        await manager.save(used);
      }

      // 6. repair COMPLETED
      repair.status = RepairStatus.COMPLETED;
      repair.completedAt = new Date();
      if (dto.notes !== undefined) {
        repair.notes = dto.notes;
      }
      await manager.save(repair);

      // 7. claim RESOLVED
      repair.claim.status = ClaimStatus.RESOLVED;
      await manager.save(repair.claim);

      // 8. timeline row, same manager, so it rolls back with everything else
      await this.claimHistoryService.record(
        manager,
        repair.claim,
        ClaimStatus.IN_REPAIR,
        ClaimStatus.RESOLVED,
        user,
        'Repair completed',
      );
    });

    // Not awaited: a slow mail server must not delay the technician's response.
    void this.notifyCompleted(id);

    // transaction shesh (commit hoye geche), ekhon parts shoho ferot dao
    return this.findOne(id);
  }

  // DELETE /repairs/:id
  async remove(id: string, user: AuthenticatedUser) {
    const repair = await this.findOne(id);

    if (repair.status === RepairStatus.COMPLETED) {
      throw new BadRequestException('A completed repair cannot be deleted');
    }

    // the claim goes back to APPROVED so a new repair can be made
    await this.dataSource.transaction(async (manager) => {
      const from = repair.claim.status;
      repair.claim.status = ClaimStatus.APPROVED;
      await manager.save(repair.claim);
      await this.claimHistoryService.record(
        manager,
        repair.claim,
        from,
        ClaimStatus.APPROVED,
        user,
        'Repair deleted',
      );
      await manager.remove(repair);
    });
    return { message: 'Repair ' + id + ' deleted' };
  }

  // Runs after the commit. A failed notification is only logged, because the repair is already done.
  private async notifyCompleted(id: string) {
    try {
      const repair = await this.repairsRepo.findOneOrFail({
        where: { id },
        relations: {
          claim: { warranty: { customer: true, product: true } },
          repairParts: { part: true },
        },
      });
      const { claim } = repair;

      await this.notificationsService.notify(
        claim.warranty.customer.id,
        NotificationType.CLAIM_STATUS,
        'Your claim is resolved',
        `The repair of your ${claim.warranty.product.name} (serial ${claim.warranty.serialNumber}) is finished.`,
        `/claims/${claim.id}`,
      );

      for (const { part } of repair.repairParts) {
        if (part.stock < part.minStock) {
          await this.notificationsService.notifyRole(
            Role.ADMIN,
            NotificationType.LOW_STOCK,
            'Low stock',
            `${part.name} (${part.sku}) has ${part.stock} left. The minimum is ${part.minStock}.`,
            '/parts/low-stock',
          );
        }
      }
    } catch (error) {
      this.logger.error(
        `Notifications for repair ${id} failed: ${(error as Error).message}`,
      );
    }
  }

  // helper used by create and update
  private async findTechnician(technicianId: string) {
    const user = await this.usersRepo.findOne({ where: { id: technicianId } });
    if (!user) {
      throw new NotFoundException('User ' + technicianId + ' not found');
    }
    if (user.role !== Role.TECHNICIAN) {
      throw new BadRequestException('User ' + technicianId + ' is not a technician');
    }
    if (!user.isActive) {
      throw new BadRequestException('Technician ' + technicianId + ' is not active');
    }
    return user;
  }
}