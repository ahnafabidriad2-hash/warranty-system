import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class SetPasswordDto {
  @ApiProperty({ description: 'The token from the emailed link' })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({ example: 'mySecret123', minLength: 6 })
  @IsString()
  @MinLength(6)
  @MaxLength(50)
  newPassword: string;
}