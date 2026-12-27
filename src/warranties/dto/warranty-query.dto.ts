import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { WarrantyStatus } from '../../common/enums/warranty-status.enum';

export class WarrantyQueryDto extends PaginationDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  search?: string;

  @ApiPropertyOptional({ enum: WarrantyStatus })
  @IsOptional()
  @IsEnum(WarrantyStatus)
  status?: WarrantyStatus;

  @ApiPropertyOptional({
    enum: [
      'serialNumber',
      '-serialNumber',
      'purchaseDate',
      '-purchaseDate',
      'expiryDate',
      '-expiryDate',
      'createdAt',
      '-createdAt',
    ],
  })
  @IsOptional()
  @IsIn([
    'serialNumber',
    '-serialNumber',
    'purchaseDate',
    '-purchaseDate',
    'expiryDate',
    '-expiryDate',
    'createdAt',
    '-createdAt',
  ])
  sort?: string;
}
