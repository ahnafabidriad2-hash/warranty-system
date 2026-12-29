import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Users } from '../../users/entities/users.entity';
import { Claims } from './claims.entity';

@Entity('claim_attachments')
export class ClaimAttachments {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  
  @Column({ type: 'varchar', length: 255 })
  fileUrl: string;

  
  @Column({ type: 'varchar', length: 255 })
  fileName: string;

  @Column({ type: 'varchar', length: 50 })
  mimeType: string;

  @Column({ type: 'int' })
  sizeBytes: number;

  
  @ManyToOne(() => Claims, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn()
  claim: Relation<Claims>;

  @ManyToOne(() => Users, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn()
  uploadedBy: Relation<Users>;

  @CreateDateColumn()
  uploadedAt: Date;
}
