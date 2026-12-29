import { Injectable, Logger } from '@nestjs/common';
import { NotificationType } from '../common/enums/notification-type.enum';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ClaimNotificationsService {
  private readonly logger = new Logger(ClaimNotificationsService.name);

  constructor(private readonly notificationsService: NotificationsService) {}

  async approved(claimId: string, customerId: string): Promise<void> {
    await this.send(
      customerId,
      NotificationType.CLAIM_STATUS,
      'Claim approved',
      `Your claim ${claimId} has been approved.`,
      `/claims/${claimId}`,
    );
  }

  async rejected(
    claimId: string,
    customerId: string,
    reason?: string | null,
  ): Promise<void> {
    await this.send(
      customerId,
      NotificationType.CLAIM_STATUS,
      'Claim rejected',
      `Your claim ${claimId} has been rejected.${reason ? ` Reason: ${reason}` : ''}`,
      `/claims/${claimId}`,
    );
  }

  async assigned(
    claimId: string,
    customerId: string,
    technicianId: string,
  ): Promise<void> {
    await this.send(
      customerId,
      NotificationType.CLAIM_STATUS,
      'Technician assigned',
      `A technician has been assigned to your claim ${claimId}.`,
      `/claims/${claimId}`,
    );
    await this.send(
      technicianId,
      NotificationType.REPAIR_ASSIGNED,
      'New repair assigned',
      `You have been assigned to claim ${claimId}.`,
      '/repairs',
    );
  }

  async cancelled(claimId: string, customerId: string): Promise<void> {
    await this.send(
      customerId,
      NotificationType.CLAIM_STATUS,
      'Claim cancelled',
      `Your claim ${claimId} has been cancelled.`,
      `/claims/${claimId}`,
    );
  }

  // A failed notification or email must not fail the claim request.
  private async send(
    userId: string,
    type: NotificationType,
    title: string,
    message: string,
    link: string,
  ): Promise<void> {
    try {
      // The message column is varchar(500).
      await this.notificationsService.notify(
        userId,
        type,
        title,
        message.slice(0, 500),
        link,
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
