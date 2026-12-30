import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClaimHistoryModule } from '../claim-history/claim-history.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RepairsModule } from '../repairs/repairs.module';
import { Warranties } from '../warranties/entities/warranties.entity';
import { ClaimAttachmentsService } from './claim-attachments.service';
import { ClaimNotificationsService } from './claim-notifications.service';
import { ClaimsController } from './claims.controller';
import { ClaimsService } from './claims.service';
import { CustomerDashboardController } from './customer-dashboard.controller';
import { CustomerDashboardService } from './customer-dashboard.service';
import { ClaimAttachments } from './entities/claim-attachments.entity';
import { Claims } from './entities/claims.entity';

@Module({
  imports: [
  
    TypeOrmModule.forFeature([Claims, Warranties, ClaimAttachments]),
  
    RepairsModule,
    ClaimHistoryModule,
    NotificationsModule,
  ],
  controllers: [ClaimsController, CustomerDashboardController],
  providers: [
    ClaimsService,
    ClaimAttachmentsService,
    ClaimNotificationsService,
    CustomerDashboardService,
  ],
  exports: [TypeOrmModule],
})
export class ClaimsModule {}
