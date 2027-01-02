import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class VerifyWarrantyDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  approve: boolean;

  @ApiPropertyOptional({
    example: 'Receipt is not valid',
    maxLength: 255,
    description: 'Required when approve is false',
  })
  // optional only when approving
  @ValidateIf(
    (dto: VerifyWarrantyDto) =>
      dto.approve === false ||
      (dto.reason !== undefined && dto.reason !== null),
  )
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'reason is required when rejecting a warranty' })
  @MaxLength(255)
  reason?: string;
}
