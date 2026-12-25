import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, Matches } from 'class-validator';
import { CreateRepairDto } from './create-repair.dto';
import { RepairStatus } from '../../common/enums/repair-status.enum';

export class UpdateRepairDto extends PartialType(
  OmitType(CreateRepairDto, ['claimId'] as const),
) {
  @ApiPropertyOptional({
    enum: [RepairStatus.ASSIGNED, RepairStatus.IN_PROGRESS],
    description: 'completed / it will take 2 days',
  })
  @IsOptional()
  @IsIn([RepairStatus.ASSIGNED, RepairStatus.IN_PROGRESS])
  status?: RepairStatus;

  @ApiPropertyOptional({
    description: 'New due date, YYYY-MM-DD (Admin only)',
    example: '2027-01-15',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'dueDate must be YYYY-MM-DD' })
  @IsDateString({ strict: true })
  dueDate?: string;
}