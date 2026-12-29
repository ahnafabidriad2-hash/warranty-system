import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { WarrantiesModule } from '../warranties/warranties.module';
import { RemindersController } from './reminders.controller';
import { RemindersService } from './reminders.service';

@Module({
  imports: [WarrantiesModule, NotificationsModule],
  controllers: [RemindersController],
  providers: [RemindersService],
})
export class RemindersModule {}