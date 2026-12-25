import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, Matches } from 'class-validator';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class PartsCostQueryDto {
  @ApiPropertyOptional({
    description: 'First completion day to count, YYYY-MM-DD',
    example: '2026-12-01',
  })
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'from must be YYYY-MM-DD' })
  @IsDateString({ strict: true })
  from?: string;

  @ApiPropertyOptional({
    description: 'Last completion day to count (included), YYYY-MM-DD',
    example: '2026-12-31',
  })
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'to must be YYYY-MM-DD' })
  @IsDateString({ strict: true })
  to?: string;
}
