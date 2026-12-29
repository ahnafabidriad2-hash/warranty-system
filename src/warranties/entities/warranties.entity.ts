import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Products } from '../../products/entities/products.entity';
import { Users } from '../../users/entities/users.entity';
import { WarrantyRegisteredBy } from '../../common/enums/warranty-registered-by.enum';
import { WarrantyStatus } from '../../common/enums/warranty-status.enum';

@Entity('warranties')
@Unique(['product', 'serialNumber'])
export class Warranties {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  serialNumber: string;

  @Column({ type: 'date' })
  purchaseDate: string;

  @Column({ type: 'date' })
  expiryDate: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({
    type: 'enum',
    enum: WarrantyStatus,
    default: WarrantyStatus.ACTIVE,
  })
  status: WarrantyStatus;

  @Column({ type: 'varchar', length: 255, nullable: true })
  receiptUrl: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  rejectionReason: string | null;

  @Column({
    type: 'enum',
    enum: WarrantyRegisteredBy,
    default: WarrantyRegisteredBy.SELLER,
  })
  registeredBy: WarrantyRegisteredBy;

  @ManyToOne(() => Products, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn()
  product: Relation<Products>;

  @ManyToOne(() => Users, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn()
  customer: Relation<Users>;

  @ManyToOne(() => Users, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn()
  seller: Relation<Users>;

  @CreateDateColumn()
  createdAt: Date;
}
