import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreatePartDto {
  @ApiProperty({ example: 'Compressor motor' })
  @IsString() 
  @IsNotEmpty() 
  name: string;

  @ApiProperty({ example: 'CMP-001' })
  @IsString()
  @IsNotEmpty()
  sku: string;

  @ApiProperty({ example: 25 })
  @IsInt() 
  @Min(0) 
  stock: number;

  @ApiPropertyOptional({ example: 5, default: 5, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  minStock?: number;

  @ApiProperty({ example: 49.99 })
  @IsNumber({ maxDecimalPlaces: 2 }) 
  @Min(0)
  unitPrice: number;
}