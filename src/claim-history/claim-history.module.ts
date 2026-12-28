import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClaimHistoryService } from './claim-history.service';
import { ClaimHistory } from './entities/claim-history.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ClaimHistory])],
  providers: [ClaimHistoryService],
  exports: [ClaimHistoryService],
})
export class ClaimHistoryModule {}
