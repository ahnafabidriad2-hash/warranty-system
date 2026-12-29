import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';


export class QueryPartsDto extends PaginationDto {
  @ApiPropertyOptional({
    example: 'screen',
    description: 'Matches the part name or the sku',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
