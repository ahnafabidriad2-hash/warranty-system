import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { Role } from '../common/enums/role.enum';
import { uploadOptions } from '../common/upload/upload.config';
import {
  ClaimAttachmentsService,
  MAX_FILES_PER_CLAIM,
} from './claim-attachments.service';
import { ClaimsService } from './claims.service';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { CreateClaimDto } from './dto/create-claim.dto';
import { RejectClaimDto } from './dto/reject-claim.dto';
import { UpdateClaimDto } from './dto/update-claim.dto';

@ApiTags('Claims')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('claims') // shob URL /claims diye shuru
export class ClaimsController {
  constructor(
    private readonly claimsService: ClaimsService,
    private readonly attachmentsService: ClaimAttachmentsService,
  ) {}

  @Post() // POST /claims
  @Roles(Role.CUSTOMER)
  create(@Body() dto: CreateClaimDto, @CurrentUser() user: AuthenticatedUser) {
    return this.claimsService.create(dto, user);
  }

  @Get() // GET /claims?page=1&limit=10
  @Roles(Role.ADMIN, Role.CUSTOMER)
  findAll(@Query() query: PaginationDto) {
    return this.claimsService.findAll(query);
  }

  @Get(':id') // GET /claims/<id>
  @Roles(Role.ADMIN, Role.CUSTOMER)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.claimsService.findOne(id);
  }

  @Get(':id/history') // GET /claims/<id>/history (timeline)
  @Roles(Role.ADMIN, Role.CUSTOMER, Role.TECHNICIAN)
  history(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.claimsService.history(id, user);
  }

  @Patch(':id') // PATCH /claims/<id>
  @Roles(Role.CUSTOMER)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClaimDto,
  ) {
    return this.claimsService.update(id, dto);
  }

  @Patch(':id/approve') // PATCH /claims/<id>/approve
  @Roles(Role.ADMIN)
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.claimsService.approve(id, user);
  }

  @Patch(':id/reject') // PATCH /claims/<id>/reject
  @Roles(Role.ADMIN)
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectClaimDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.claimsService.reject(id, dto, user);
  }

  @Patch(':id/assign') // PATCH /claims/<id>/assign
  @Roles(Role.ADMIN)
  assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignTechnicianDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.claimsService.assignTechnician(id, dto, user);
  }

  @Delete(':id') // DELETE /claims/<id>
  @Roles(Role.ADMIN)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.claimsService.remove(id);
  }

  // ---- Attachments (photo, receipt) ----

  // Ekhane ParseUUIDPipe nei: Multer file age disk e rekhe dey, tai id check service e hoy,
  // jate bhul id hole upload hoya file muche felte pare.
  @Post(':id/attachments') // POST /claims/<id>/attachments (form-data, field nam: files)
  @Roles(Role.CUSTOMER)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: { type: 'array', items: { type: 'string', format: 'binary' } },
      },
    },
  })
  @UseInterceptors(FilesInterceptor('files', MAX_FILES_PER_CLAIM, uploadOptions))
  addAttachments(
    @Param('id') id: string,
    @UploadedFiles() files: Express.Multer.File[],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.attachmentsService.add(id, files, user);
  }

  @Get(':id/attachments') // GET /claims/<id>/attachments
  @Roles(Role.ADMIN, Role.CUSTOMER)
  listAttachments(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.attachmentsService.list(id, user);
  }

  @Delete(':id/attachments/:attachmentId') // DELETE /claims/<id>/attachments/<attachmentId>
  @Roles(Role.ADMIN, Role.CUSTOMER)
  removeAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.attachmentsService.remove(id, attachmentId, user);
  }
}
