import {
  AfterLoad,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Claims } from '../../claims/entities/claims.entity';
import { today } from '../../common/date.util';
import { RepairStatus } from '../../common/enums/repair-status.enum';
import { Feedback } from '../../feedback/entities/feedback.entity';
import { Users } from '../../users/entities/users.entity';
import { RepairParts } from './repair-parts.entity';

@Entity('repairs')
export class Repairs {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: RepairStatus, default: RepairStatus.ASSIGNED })
  status: RepairStatus;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  // set when status becomes COMPLETED
  @Column({ type: 'datetime', nullable: true })
  completedAt: Date | null;

  // the repair should be finished by this day
  @Column({ type: 'date', nullable: true })
  dueDate: string | null;

  // Not a column: worked out from status and dueDate each time a repair is read.
  isOverdue?: boolean;

  @AfterLoad()
  setIsOverdue() {
    this.isOverdue =
      this.status !== RepairStatus.COMPLETED &&
      !!this.dueDate &&
      this.dueDate < today();
  }

  // one claim = one repair
  @OneToOne(() => Claims, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn()
  claim: Relation<Claims>;

  @ManyToOne(() => Users, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn()
  technician: Relation<Users>;

  @OneToMany(() => RepairParts, (rp) => rp.repair)
  repairParts: Relation<RepairParts[]>;

  // the column is in the feedback table, so this adds none here
  @OneToOne(() => Feedback, (feedback) => feedback.repair)
  feedback: Relation<Feedback> | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
