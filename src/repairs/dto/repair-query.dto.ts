import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { RepairStatus } from '../../common/enums/repair-status.enum';

export class RepairQueryDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'true: only overdue repairs, false: only repairs not overdue',
  })
  @IsOptional()
  // A query value is always text, so 'true' and 'false' become real booleans here.
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  overdue?: boolean;

  @ApiPropertyOptional({ enum: RepairStatus })
  @IsOptional()
  @IsEnum(RepairStatus)
  status?: RepairStatus;

  @ApiPropertyOptional({ example: '22222222-2222-4222-8222-222222222222' })
  @IsOptional()
  @IsUUID()
  technicianId?: string;
}
