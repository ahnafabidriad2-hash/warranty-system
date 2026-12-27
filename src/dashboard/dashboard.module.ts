import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Claims } from '../claims/entities/claims.entity';
import { Parts } from '../parts/entities/parts.entity';
import { Repairs } from '../repairs/entities/repairs.entity';
import { Users } from '../users/entities/users.entity';
import { Warranties } from '../warranties/entities/warranties.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Users, Warranties, Claims, Repairs, Parts]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
