import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Claims } from '../claims/entities/claims.entity';
import { RepairParts } from '../repairs/entities/repair-parts.entity';
import { Repairs } from '../repairs/entities/repairs.entity';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [TypeOrmModule.forFeature([Claims, Repairs, RepairParts])],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
