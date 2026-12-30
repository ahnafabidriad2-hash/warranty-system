import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class ReplaceWarrantyDto {
  @ApiProperty({ example: 'SN-2026-001', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  serialNumber: string;

  @ApiProperty({ example: '2026-11-15', format: 'date' })
  @IsDateString()
  purchaseDate: string;

  @ApiProperty({ example: '99999999-9999-4999-8999-999999999999' })
  @IsUUID()
  productId: string;

  @ApiProperty({ example: '33333333-3333-4333-8333-333333333333' })
  @IsUUID()
  customerId: string;

  @ApiPropertyOptional({
    example: '77777777-7777-4777-8777-777777777777',
    description:
      'Required for admins. Sellers can leave it out; it is always their own id.',
  })
  @IsOptional()
  @IsUUID()
  sellerId?: string;
}
