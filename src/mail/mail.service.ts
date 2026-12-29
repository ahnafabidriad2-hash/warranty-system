import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailerService } from '@nestjs-modules/mailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private readonly mailer: MailerService,
    private readonly config: ConfigService,
  ) {}

  async send(to: string, subject: string, text: string): Promise<boolean> {
    if (!this.config.get<string>('MAIL_HOST')) {
      this.logger.warn(`MAIL_HOST not set, email to ${to} skipped: ${subject}`);
      return false;
    }
    try {
      await this.mailer.sendMail({ to, subject, text });
      return true;
    } catch (error) {
      this.logger.error(`Email to ${to} failed: ${(error as Error).message}`);
      return false;
    }
  }

  link(path: string): string {
    const base = this.config.get<string>('APP_URL') ?? 'http://localhost:3001';
    return base.replace(/\/$/, '') + path;
  }
}