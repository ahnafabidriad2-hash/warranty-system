import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsObject, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { ReplaceWarrantyDto } from './replace-warranty.dto';
import { WalkInCustomerDto } from './walk-in-customer.dto';

// Send exactly one of customerId or customer; the service checks this.
export class CreateWarrantyDto extends OmitType(ReplaceWarrantyDto, [
  'customerId',
] as const) {
  @ApiPropertyOptional({
    example: '33333333-3333-4333-8333-333333333333',
    description: 'For a customer who already has an account',
  })
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ApiPropertyOptional({
    type: WalkInCustomerDto,
    description:
      'For a walk-in customer: use this instead of customerId. An account is created and a set-password link is emailed.',
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => WalkInCustomerDto)
  customer?: WalkInCustomerDto;
}
