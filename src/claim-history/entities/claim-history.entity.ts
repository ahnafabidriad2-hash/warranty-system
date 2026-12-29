import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Claims } from '../../claims/entities/claims.entity';
import { ClaimStatus } from '../../common/enums/claim-status.enum';
import { Users } from '../../users/entities/users.entity';

// Claim er prottek status bodlanor ekta kore row (timeline)
@Entity('claim_history')
export class ClaimHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // prothom row te fromStatus null (claim ta notun)
  @Column({ type: 'enum', enum: ClaimStatus, nullable: true })
  fromStatus: ClaimStatus | null;

  @Column({ type: 'enum', enum: ClaimStatus })
  toStatus: ClaimStatus;

  @Column({ type: 'varchar', length: 500, nullable: true })
  note: string | null;

  // claim delete hole tar history o delete hoy
  @ManyToOne(() => Claims, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn()
  claim: Relation<Claims>;

  // ke status ta bodlalo
  @ManyToOne(() => Users, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn()
  changedBy: Relation<Users>;

  @CreateDateColumn()
  changedAt: Date;
}
