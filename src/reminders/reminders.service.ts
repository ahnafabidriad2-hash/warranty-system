import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { daysFromToday } from '../common/date.util';
import { NotificationType } from '../common/enums/notification-type.enum';
import { NotificationsService } from '../notifications/notifications.service';
import { WarrantiesService } from '../warranties/warranties.service';

const REMIND_DAYS = [30, 7];

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly warrantiesService: WarrantiesService,
    private readonly notificationsService: NotificationsService,
  ) {}

  @Cron('0 9 * * *', { timeZone: 'Asia/Dhaka' })
  async handleDailyReminders() {
    const sent = await this.sendExpiryReminders();
    this.logger.log(`Expiry reminders sent: ${sent}`);
  }

  async sendExpiryReminders(): Promise<number> {
    let sent = 0;
    for (const days of REMIND_DAYS) {
      const warranties = await this.warrantiesService.findExpiringOn(
        daysFromToday(days),
      );
      for (const w of warranties) {
        await this.notificationsService.notify(
          w.customer.id,
          NotificationType.WARRANTY_EXPIRY,
          `Your warranty ends in ${days} days`,
          `The warranty for ${w.product.name} (serial ${w.serialNumber}) ends on ${w.expiryDate}.`,
          `/warranties/${w.id}`,
        );
        sent++;
      }
    }
    return sent;
  }
}