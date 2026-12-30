import { PartialType } from '@nestjs/swagger';
import { ReplaceWarrantyDto } from './replace-warranty.dto';

export class UpdateWarrantyDto extends PartialType(ReplaceWarrantyDto) {}
