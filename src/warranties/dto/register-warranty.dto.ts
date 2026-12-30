import { PickType } from '@nestjs/swagger';
import { ReplaceWarrantyDto } from './replace-warranty.dto';

// The customer comes from the token and the seller from the product.
export class RegisterWarrantyDto extends PickType(ReplaceWarrantyDto, [
  'serialNumber',
  'purchaseDate',
  'productId',
] as const) {}
