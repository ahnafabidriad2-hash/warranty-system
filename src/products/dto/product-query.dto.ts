import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class ProductQueryDto extends PaginationDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({
    enum: [
      'name',
      '-name',
      'createdAt',
      '-createdAt',
      'warrantyMonths',
      '-warrantyMonths',
    ],
  })
  @IsOptional()
  @IsIn([
    'name',
    '-name',
    'createdAt',
    '-createdAt',
    'warrantyMonths',
    '-warrantyMonths',
  ])
  sort?: string;
}
