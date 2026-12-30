import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { ClaimStatus } from '../../common/enums/claim-status.enum';


export class QueryClaimsDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ClaimStatus, description: 'Only claims with this status' })
  @IsOptional()
  @IsEnum(ClaimStatus)
  status?: ClaimStatus;

  @ApiPropertyOptional({
    example: 'screen',
    description: 'Matches the issue description or the warranty serial number',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
