import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClaimHistoryModule } from '../claim-history/claim-history.module';
import { RepairsModule } from '../repairs/repairs.module';
import { Warranties } from '../warranties/entities/warranties.entity';
import { ClaimAttachmentsService } from './claim-attachments.service';
import { ClaimsController } from './claims.controller';
import { ClaimsService } from './claims.service';
import { CustomerDashboardController } from './customer-dashboard.controller';
import { CustomerDashboardService } from './customer-dashboard.service';
import { ClaimAttachments } from './entities/claim-attachments.entity';
import { Claims } from './entities/claims.entity';

@Module({
  imports: [
    // Warranties lagbe, karon claim submit e warranty khuji
    TypeOrmModule.forFeature([Claims, Warranties, ClaimAttachments]),
    // RepairsModule theke RepairsService ashe (assign technician er jonno)
    RepairsModule,
    // timeline likhar jonno
    ClaimHistoryModule,
  ],
  controllers: [ClaimsController, CustomerDashboardController],
  providers: [ClaimsService, ClaimAttachmentsService, CustomerDashboardService],
  exports: [TypeOrmModule],
})
export class ClaimsModule {}
