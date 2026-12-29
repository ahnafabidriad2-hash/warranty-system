import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { promises as fs } from 'fs';
import { basename, join } from 'path';
import { Repository } from 'typeorm';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ClaimStatus } from '../common/enums/claim-status.enum';
import { Role } from '../common/enums/role.enum';
import { getUploadDir } from '../common/upload/upload.config';
import { Warranties } from '../warranties/entities/warranties.entity';
import { ClaimAttachments } from './entities/claim-attachments.entity';
import { Claims } from './entities/claims.entity';

// ek claim e maximum koyta file
export const MAX_FILES_PER_CLAIM = 5;

@Injectable()
export class ClaimAttachmentsService {
  constructor(
    @InjectRepository(ClaimAttachments)
    private readonly attachmentsRepo: Repository<ClaimAttachments>,
    @InjectRepository(Claims)
    private readonly claimsRepo: Repository<Claims>,
    @InjectRepository(Warranties)
    private readonly warrantiesRepo: Repository<Warranties>,
  ) {}

  
  async add(claimId: string, files: Express.Multer.File[], user: AuthenticatedUser) {
    try {
      
      if (!isUUID(claimId)) {
        throw new BadRequestException('Validation failed (uuid is expected)');
      }
      if (!files || files.length === 0) {
        throw new BadRequestException('At least one file is required');
      }

      const claim = await this.findClaimFor(claimId, user);
      if (claim.status !== ClaimStatus.PENDING) {
        throw new BadRequestException(
          `Files can be added only while the claim is PENDING (this one is ${claim.status})`,
        );
      }

      const count = await this.attachmentsRepo.count({
        where: { claim: { id: claim.id } },
      });
      if (count + files.length > MAX_FILES_PER_CLAIM) {
        throw new BadRequestException(
          `A claim can have at most ${MAX_FILES_PER_CLAIM} files (it already has ${count})`,
        );
      }

      const rows = files.map((file) =>
        this.attachmentsRepo.create({
          fileUrl: '/uploads/' + file.filename,
          fileName: file.originalname.slice(0, 255),
          mimeType: file.mimetype,
          sizeBytes: file.size,
          claim,
          uploadedBy: { id: user.id },
        }),
      );
      const saved = await this.attachmentsRepo.save(rows);
      return saved.map((row) => this.toResponse(row));
    } catch (error) {
      await this.removeFiles(files?.map((file) => file.filename) ?? []);
      throw error;
    }
  }

  // GET /claims/:id/attachments
  async list(claimId: string, user: AuthenticatedUser) {
    const claim = await this.findClaimFor(claimId, user);
    const rows = await this.attachmentsRepo.find({
      where: { claim: { id: claim.id } },
      order: { uploadedAt: 'ASC' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async remove(claimId: string, attachmentId: string, user: AuthenticatedUser) {
    const claim = await this.findClaimFor(claimId, user);

    const attachment = await this.attachmentsRepo.findOne({
      where: { id: attachmentId, claim: { id: claim.id } },
    });
    if (!attachment) {
      throw new NotFoundException(`Attachment ${attachmentId} not found`);
    }

    // customer shudhu PENDING claim er file muchte pare, Admin jekono shomoy
    if (user.role === Role.CUSTOMER && claim.status !== ClaimStatus.PENDING) {
      throw new BadRequestException(
        `Files can be removed only while the claim is PENDING (this one is ${claim.status})`,
      );
    }

    await this.attachmentsRepo.remove(attachment);
    await this.removeFiles([basename(attachment.fileUrl)]);
    return { message: `Attachment ${attachmentId} deleted` };
  }

  // Claim delete korar AGE ClaimsService eta diye file er nam gulo niye rakhe,
  // karon claim delete holei database attachment row gulo nijei muche dey
  async fileNamesOfClaim(claimId: string) {
    const rows = await this.attachmentsRepo.find({
      where: { claim: { id: claimId } },
    });
    return rows.map((row) => basename(row.fileUrl));
  }

  async removeFiles(fileNames: string[]) {
    for (const name of fileNames) {
      await fs.rm(join(getUploadDir(), name), { force: true });
    }
  }

  // claim ache kina (404), ar customer hole nijer claim kina (403)
  private async findClaimFor(claimId: string, user: AuthenticatedUser) {
    const claim = await this.claimsRepo.findOne({
      where: { id: claimId },
      relations: { warranty: true },
    });
    if (!claim) {
      throw new NotFoundException(`Claim ${claimId} not found`);
    }
    if (user.role === Role.CUSTOMER) {
      const isOwner = await this.warrantiesRepo.exists({
        where: { id: claim.warranty.id, customer: { id: user.id } },
      });
      if (!isOwner) {
        throw new ForbiddenException('This claim is not yours');
      }
    }
    return claim;
  }

  private toResponse(row: ClaimAttachments) {
    return {
      id: row.id,
      fileUrl: row.fileUrl,
      fileName: row.fileName,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      uploadedAt: row.uploadedAt,
    };
  }
}
