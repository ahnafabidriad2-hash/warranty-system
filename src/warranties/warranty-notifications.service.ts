import { Injectable, Logger } from '@nestjs/common';
import { NotificationType } from '../common/enums/notification-type.enum';
import { WarrantyStatus } from '../common/enums/warranty-status.enum';
import { NotificationsService } from '../notifications/notifications.service';
import type { Warranties } from './entities/warranties.entity';

@Injectable()
export class WarrantyNotificationsService {
  private readonly logger = new Logger(WarrantyNotificationsService.name);

  constructor(private readonly notificationsService: NotificationsService) {}

  // A customer registered a warranty: the seller has to verify it
  async registered(warranty: Warranties): Promise<void> {
    await this.send(
      warranty.seller.id,
      warranty,
      'Warranty waiting for verification',
      `${warranty.customer.name} registered a warranty for ${this.label(warranty)}. Please approve or reject it.`,
    );
  }

  // The seller or an admin approved or rejected it: tell the customer
  async verified(warranty: Warranties): Promise<void> {
    const approved = warranty.status === WarrantyStatus.ACTIVE;
    await this.send(
      warranty.customer.id,
      warranty,
      approved ? 'Warranty approved' : 'Warranty rejected',
      approved
        ? `Your warranty for ${this.label(warranty)} is approved. It is valid until ${warranty.expiryDate}.`
        : `Your warranty for ${this.label(warranty)} was rejected. Reason: ${warranty.rejectionReason}`,
    );
  }

  private label(warranty: Warranties): string {
    return `${warranty.product.name} (serial ${warranty.serialNumber})`;
  }

  // The warranty is already saved, so a failed notification must not fail the request
  private async send(
    userId: string,
    warranty: Warranties,
    title: string,
    message: string,
  ): Promise<void> {
    try {
      await this.notificationsService.notify(
        userId,
        NotificationType.REGISTRATION,
        title,
        message.slice(0, 500), // the message column is varchar(500)
        `/warranties/${warranty.id}`,
      );
    } catch (error) {
      this.logger.error(
        `Could not notify user ${userId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
