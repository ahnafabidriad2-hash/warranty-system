import { ApiProperty } from '@nestjs/swagger';
import { WarrantyRegisteredBy } from '../../common/enums/warranty-registered-by.enum';
import { WarrantyStatus } from '../../common/enums/warranty-status.enum';

export class WarrantyResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'SN-2026-001', maxLength: 100 })
  serialNumber: string;

  @ApiProperty({ example: '2026-11-15', format: 'date' })
  purchaseDate: string;

  @ApiProperty({ example: '2027-11-15', format: 'date' })
  expiryDate: string;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ enum: WarrantyStatus, example: WarrantyStatus.ACTIVE })
  status: WarrantyStatus;

  @ApiProperty({
    nullable: true,
    example: '/uploads/receipts/receipt.pdf',
  })
  receiptUrl: string | null;

  @ApiProperty({ nullable: true, example: null })
  rejectionReason: string | null;

  @ApiProperty({
    enum: WarrantyRegisteredBy,
    example: WarrantyRegisteredBy.SELLER,
  })
  registeredBy: WarrantyRegisteredBy;

  @ApiProperty({ type: 'object', additionalProperties: true })
  product: Record<string, unknown>;

  @ApiProperty({ type: 'object', additionalProperties: true })
  customer: Record<string, unknown>;

  @ApiProperty({ type: 'object', additionalProperties: true })
  seller: Record<string, unknown>;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;
}

export class WarrantyListMetaDto {
  @ApiProperty({ example: 40 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 4 })
  totalPages: number;
}

export class WarrantyListResponseDto {
  @ApiProperty({ type: [WarrantyResponseDto] })
  data: WarrantyResponseDto[];

  @ApiProperty({ type: WarrantyListMetaDto })
  meta: WarrantyListMetaDto;
}

export class WarrantyValidityResponseDto {
  @ApiProperty({ example: true })
  isValid: boolean;

  @ApiProperty({ example: '2027-11-15', format: 'date' })
  expiryDate: string;
}

export class PublicWarrantyCheckDto {
  @ApiProperty({ example: 'Smartphone X' })
  productName: string;

  @ApiProperty({ nullable: true, example: 'Example Brand' })
  brand: string | null;

  @ApiProperty({ enum: WarrantyStatus, example: WarrantyStatus.ACTIVE })
  status: WarrantyStatus;

  @ApiProperty({ example: '2027-11-15', format: 'date' })
  expiryDate: string;

  @ApiProperty({ example: false })
  expired: boolean;
}
