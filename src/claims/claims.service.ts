import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ClaimHistoryService } from '../claim-history/claim-history.service';
import { today } from '../common/date.util';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { ClaimStatus } from '../common/enums/claim-status.enum';
import { Role } from '../common/enums/role.enum';
import { RepairsService } from '../repairs/repairs.service';
import { Warranties } from '../warranties/entities/warranties.entity';
import { ClaimAttachmentsService } from './claim-attachments.service';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { CreateClaimDto } from './dto/create-claim.dto';
import { RejectClaimDto } from './dto/reject-claim.dto';
import { UpdateClaimDto } from './dto/update-claim.dto';
import { Claims } from './entities/claims.entity';

@Injectable()
export class ClaimsService {
  constructor(
    
    @InjectRepository(Claims)
    private readonly claimsRepo: Repository<Claims>,
    
    @InjectRepository(Warranties)
    private readonly warrantiesRepo: Repository<Warranties>,
   
    private readonly repairsService: RepairsService,
    
    private readonly historyService: ClaimHistoryService,
   
    private readonly attachmentsService: ClaimAttachmentsService,
    
    private readonly dataSource: DataSource,
  ) {}

  
  async create(dto: CreateClaimDto, user: AuthenticatedUser) {
    
    const warranty = await this.warrantiesRepo.findOne({
      where: { id: dto.warrantyId },
    });
    if (!warranty) {
      throw new NotFoundException(`Warranty ${dto.warrantyId} not found`); // 404
    }

    
    await this.checkWarrantyOwner(warranty.id, user);

   
    if (warranty.expiryDate < today()) {
      throw new BadRequestException('Warranty has expired'); // 400
    }

    
    return this.dataSource.transaction(async (manager) => {
      const claim = manager.create(Claims, {
        issueDescription: dto.issueDescription,
        warranty,
      });
      const saved = await manager.save(claim);
      await this.historyService.record(
        manager,
        saved,
        null,
        ClaimStatus.PENDING,
        user,
        'Claim submitted',
      );
      return saved;
    });
  }

  
  async findAll(query: PaginationDto) {
    const [items, total] = await this.claimsRepo.findAndCount({
      relations: { warranty: true },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      order: { createdAt: 'DESC' },
    });
    return paginate(items, total, query);
  }

  
  async findOne(id: string) {
    const claim = await this.claimsRepo.findOne({
      where: { id },
      relations: { warranty: true },
    });
    if (!claim) {
      throw new NotFoundException(`Claim ${id} not found`); // 404
    }
    return claim;
  }

  
  async history(id: string, user: AuthenticatedUser) {
    const claim = await this.findOne(id);
    await this.checkWarrantyOwner(claim.warranty.id, user, 'This claim is not yours');
    return this.historyService.findForClaim(claim.id);
  }

  
  async update(id: string, dto: UpdateClaimDto) {
    const claim = await this.findOne(id);
    if (claim.status !== ClaimStatus.PENDING) {
      throw new BadRequestException(
        `Only a PENDING claim can be edited (this one is ${claim.status})`,
      ); // 400
    }
    if (dto.issueDescription !== undefined) {
      claim.issueDescription = dto.issueDescription;
    }
    return this.claimsRepo.save(claim);
  }


  async approve(id: string, user: AuthenticatedUser) {
    const claim = await this.findOne(id);
    if (claim.status !== ClaimStatus.PENDING) {
      throw new BadRequestException(
        `Only a PENDING claim can be approved (this one is ${claim.status})`,
      ); // 400
    }
    await this.changeStatus(claim, ClaimStatus.APPROVED, user);
    return claim;
  }

  
  async reject(id: string, dto: RejectClaimDto, user: AuthenticatedUser) {
    const claim = await this.findOne(id);
    if (claim.status !== ClaimStatus.PENDING) {
      throw new BadRequestException(
        `Only a PENDING claim can be rejected (this one is ${claim.status})`,
      ); // 400
    }
    claim.rejectionReason = dto.rejectionReason;
    await this.changeStatus(claim, ClaimStatus.REJECTED, user, dto.rejectionReason);
    return claim;
  }

  async assignTechnician(
    claimId: string,
    dto: AssignTechnicianDto,
    user: AuthenticatedUser,
  ) {
    const repair = await this.repairsService.create({
      claimId,
      technicianId: dto.technicianId,
    });
    await this.historyService.record(
      this.dataSource.manager,
      repair.claim,
      ClaimStatus.APPROVED,
      ClaimStatus.IN_REPAIR,
      user,
      'Technician assigned',
    );
    return repair;
  }

  
  async remove(id: string) {
    const claim = await this.findOne(id);
   
    const fileNames = await this.attachmentsService.fileNamesOfClaim(id);
    await this.claimsRepo.remove(claim);
    
    await this.attachmentsService.removeFiles(fileNames);
    return { message: `Claim ${id} deleted` };
  }

  private changeStatus(
    claim: Claims,
    to: ClaimStatus,
    user: AuthenticatedUser,
    note?: string,
  ) {
    const from = claim.status;
    return this.dataSource.transaction(async (manager) => {
      claim.status = to;
      await manager.save(claim);
      await this.historyService.record(manager, claim, from, to, user, note);
    });
  }

  private async checkWarrantyOwner(
    warrantyId: string,
    user: AuthenticatedUser,
    message = 'This warranty is not yours',
  ) {
    if (user.role !== Role.CUSTOMER) {
      return;
    }
    const isOwner = await this.warrantiesRepo.exists({
      where: { id: warrantyId, customer: { id: user.id } },
    });
    if (!isOwner) {
      throw new ForbiddenException(message); // 403
    }
  }
}
