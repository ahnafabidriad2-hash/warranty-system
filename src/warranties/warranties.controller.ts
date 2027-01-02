import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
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
import { CreateWarrantyDto } from './dto/create-warranty.dto';
import { RegisterWarrantyDto } from './dto/register-warranty.dto';
import { ReplaceWarrantyDto } from './dto/replace-warranty.dto';
import { UpdateWarrantyDto } from './dto/update-warranty.dto';
import { WarrantyQueryDto } from './dto/warranty-query.dto';
import {
  WarrantyListResponseDto,
  WarrantyResponseDto,
  WarrantyValidityResponseDto,
} from './dto/warranty-response.dto';
import { RemoveUploadOnErrorInterceptor } from './remove-upload-on-error.interceptor';
import { WarrantiesService } from './warranties.service';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { PublicWarrantyQueryDto } from './dto/public-warranty-query.dto';
import { VerifyWarrantyDto } from './dto/verify-warranty.dto';
import { ExpiringWarrantiesQueryDto } from './dto/expiring-warranties-query.dto';
import { PublicWarrantyCheckDto } from './dto/warranty-response.dto';

@ApiTags('Warranties')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('warranties')
export class WarrantiesController {
  constructor(private readonly warrantiesService: WarrantiesService) {}

  @Post()
  @Roles(Role.SELLER, Role.ADMIN)
  @ApiOperation({
    summary:
      'Register a warranty for an existing or a walk-in customer (Seller, Admin)',
  })
  @ApiResponse({
    status: 201,
    description: 'Warranty registered',
    type: WarrantyResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input or product is inactive',
  })
  @ApiResponse({
    status: 404,
    description: 'Product, customer, or seller not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Serial number already exists for this product',
  })
  create(
    @Body() dto: CreateWarrantyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warrantiesService.create(dto, user);
  }

  @Post('register')
  @Roles(Role.CUSTOMER)
  @ApiOperation({
    summary:
      'Register your own warranty with its receipt (jpg, png or pdf, max 5 MB); it stays PENDING_VERIFICATION until the seller verifies it (Customer)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['serialNumber', 'purchaseDate', 'productId', 'receipt'],
      properties: {
        serialNumber: { type: 'string', example: 'SN-2026-001' },
        purchaseDate: { type: 'string', format: 'date', example: '2026-11-15' },
        productId: {
          type: 'string',
          format: 'uuid',
          example: '99999999-9999-4999-8999-999999999999',
        },
        receipt: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(
    RemoveUploadOnErrorInterceptor,
    FileInterceptor('receipt', uploadOptions),
  )
  @ApiResponse({
    status: 201,
    description: 'Warranty registered, waiting for verification',
    type: WarrantyResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input, missing receipt, or product is inactive',
  })
  @ApiResponse({ status: 404, description: 'Product not found' })
  @ApiResponse({
    status: 409,
    description: 'Serial number already exists for this product',
  })
  register(
    @Body() dto: RegisterWarrantyDto,
    @UploadedFile() receipt: Express.Multer.File | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warrantiesService.register(dto, receipt, user);
  }

  @Get()
  @Roles(Role.SELLER, Role.ADMIN)
  @ApiOperation({ summary: 'List warranties' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['PENDING_VERIFICATION', 'ACTIVE', 'REJECTED'],
  })
  @ApiQuery({ name: 'sort', required: false, type: String })
  @ApiResponse({
    status: 200,
    description: 'Paginated warranties',
    type: WarrantyListResponseDto,
  })
  findAll(
    @Query() query: WarrantyQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warrantiesService.findAll(query, user);
  }

  @Get('check')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(ThrottlerGuard)
  @ApiOperation({ summary: 'Public warranty check by serial number' })
  @ApiQuery({ name: 'serial', required: true, type: String })
  @ApiResponse({
    status: 200,
    description: 'Public warranty details',
    type: PublicWarrantyCheckDto,
  })
  @ApiResponse({ status: 404, description: 'Serial number not found' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  checkPublic(@Query() query: PublicWarrantyQueryDto) {
    return this.warrantiesService.checkPublic(query.serial);
  }

  @Get('expiring')
  @Roles(Role.SELLER, Role.ADMIN)
  @ApiOperation({ summary: 'List warranties expiring within a date range' })
  @ApiQuery({ name: 'days', required: false, type: Number, example: 30 })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiResponse({
    status: 200,
    description: 'Paginated expiring warranties',
    type: WarrantyListResponseDto,
  })
  findExpiring(
    @Query() query: ExpiringWarrantiesQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warrantiesService.findExpiring(query, user);
  }

  @Get('customer')
  @Roles(Role.CUSTOMER)
  @ApiOperation({
    summary: 'List active warranties for the authenticated customer',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiResponse({
    status: 200,
    description: 'Paginated active warranties for the customer',
    type: WarrantyListResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({
    status: 403,
    description: 'Only customers may access this endpoint',
  })
  @ApiResponse({ status: 400, description: 'Invalid pagination parameters' })
  findForCustomer(
    @CurrentUser() user: AuthenticatedUser,
    @Query() pagination: PaginationDto,
  ) {
    return this.warrantiesService.findForCustomer(user.id, pagination);
  }

  @Patch(':id/verify')
  @Roles(Role.SELLER, Role.ADMIN)
  @ApiOperation({
    summary: 'Approve or reject a pending warranty registration',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Warranty verification updated',
    type: WarrantyResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Warranty is not pending, or a rejection has no reason',
  })
  @ApiResponse({ status: 403, description: 'Seller does not own the warranty' })
  @ApiResponse({ status: 404, description: 'Warranty not found' })
  verify(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: VerifyWarrantyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warrantiesService.verify(id, dto, user);
  }

  @Get(':id/validity')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Check whether a warranty is still valid' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Warranty validity and expiry date',
    type: WarrantyValidityResponseDto,
  })
  @ApiResponse({ status: 400, description: 'The id is not a valid UUID' })
  @ApiResponse({ status: 404, description: 'Warranty not found' })
  checkValidity(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.warrantiesService.checkValidity(id);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.SELLER, Role.CUSTOMER)
  @ApiOperation({
    summary:
      'Get a warranty by id, including inactive warranties (Seller, Customer: own only)',
  })
  @ApiResponse({ status: 403, description: 'Not your warranty' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Warranty details',
    type: WarrantyResponseDto,
  })
  @ApiResponse({ status: 400, description: 'The id is not a valid UUID' })
  @ApiResponse({ status: 404, description: 'Warranty not found' })
  findOne(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warrantiesService.findOneFor(id, user);
  }

  @Put(':id')
  @Roles(Role.SELLER, Role.ADMIN)
  @ApiOperation({ summary: 'Replace a warranty, Seller: own only' })
  @ApiResponse({ status: 403, description: 'Not your warranty' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Warranty replaced',
    type: WarrantyResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input, UUID, or inactive product',
  })
  @ApiResponse({
    status: 404,
    description: 'Warranty or related record not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Serial number already exists for this product',
  })
  replace(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReplaceWarrantyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warrantiesService.replace(id, dto, user);
  }

  @Patch(':id')
  @Roles(Role.SELLER, Role.ADMIN)
  @ApiOperation({ summary: 'Partially update a warranty, Seller: own only' })
  @ApiResponse({ status: 403, description: 'Not your warranty' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Warranty updated',
    type: WarrantyResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input, UUID, or inactive product',
  })
  @ApiResponse({
    status: 404,
    description: 'Warranty or related record not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Serial number already exists for this product',
  })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateWarrantyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warrantiesService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.SELLER, Role.ADMIN)
  @ApiOperation({
    summary: 'Deactivate a warranty (soft delete), Seller: own only',
  })
  @ApiResponse({ status: 403, description: 'Not your warranty' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description:
      'Warranty deactivated; repeat deletes return the inactive warranty',
    type: WarrantyResponseDto,
  })
  @ApiResponse({ status: 400, description: 'The id is not a valid UUID' })
  @ApiResponse({ status: 404, description: 'Warranty not found' })
  remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warrantiesService.remove(id, user);
  }
}
