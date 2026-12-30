import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Claims } from '../claims/entities/claims.entity';
import { Products } from '../products/entities/products.entity';
import { Users } from '../users/entities/users.entity';
import { UsersModule } from '../users/users.module';
import { Warranties } from './entities/warranties.entity';
import { SellerDashboardController } from './seller-dashboard.controller';
import { SellerDashboardService } from './seller-dashboard.service';
import { WarrantiesController } from './warranties.controller';
import { WarrantiesService } from './warranties.service';
import { ThrottlerGuard } from '@nestjs/throttler';

@Module({
  imports: [
    TypeOrmModule.forFeature([Warranties, Products, Users, Claims]),
    UsersModule,
  ],
  controllers: [WarrantiesController, SellerDashboardController],
  providers: [WarrantiesService, SellerDashboardService, ThrottlerGuard],
  exports: [TypeOrmModule, WarrantiesService],
})
export class WarrantiesModule {}
