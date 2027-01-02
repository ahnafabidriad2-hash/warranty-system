import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Claims } from '../claims/entities/claims.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { Products } from '../products/entities/products.entity';
import { Users } from '../users/entities/users.entity';
import { UsersModule } from '../users/users.module';
import { Warranties } from './entities/warranties.entity';
import { SellerDashboardController } from './seller-dashboard.controller';
import { SellerDashboardService } from './seller-dashboard.service';
import { WarrantiesController } from './warranties.controller';
import { WarrantiesService } from './warranties.service';
import { WarrantyNotificationsService } from './warranty-notifications.service';
import { ThrottlerGuard } from '@nestjs/throttler';

@Module({
  imports: [
    TypeOrmModule.forFeature([Warranties, Products, Users, Claims]),
    UsersModule,
    NotificationsModule,
  ],
  controllers: [WarrantiesController, SellerDashboardController],
  providers: [
    WarrantiesService,
    WarrantyNotificationsService,
    SellerDashboardService,
    ThrottlerGuard,
  ],
  exports: [TypeOrmModule, WarrantiesService],
})
export class WarrantiesModule {}
