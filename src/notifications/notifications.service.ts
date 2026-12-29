import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { paginate } from '../common/dto/pagination.dto';
import { NotificationType } from '../common/enums/notification-type.enum';
import { MailService } from '../mail/mail.service';
import { Users } from '../users/entities/users.entity';
import { NotificationQueryDto } from './dto/notification-query.dto';
import { Notifications } from './entities/notifications.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notifications)
    private readonly notificationsRepo: Repository<Notifications>,
    @InjectRepository(Users) private readonly usersRepo: Repository<Users>,
    private readonly mailService: MailService,
  ) {}

  async notify(
    userId: string,
    type: NotificationType,
    title: string,
    message: string,
    link?: string,
  ): Promise<Notifications> {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }
    const saved = await this.notificationsRepo.save(
      this.notificationsRepo.create({
        type,
        title,
        message,
        link: link ?? null,
        user,
      }),
    );
    const text = link
      ? `${message}\n\nOpen: ${this.mailService.link(link)}`
      : message;
    await this.mailService.send(user.email, title, text); 
    return saved;
  }

  async notifyRole(
    role: Users['role'],
    type: NotificationType,
    title: string,
    message: string,
    link?: string,
  ): Promise<number> {
    const users = await this.usersRepo.find({
      where: { role, isActive: true },
    });
    for (const user of users) {
      await this.notify(user.id, type, title, message, link);
    }
    return users.length;
  }

  async findMine(userId: string, query: NotificationQueryDto) {
    const [items, total] = await this.notificationsRepo.findAndCount({
      where: {
        user: { id: userId },
        ...(query.unread ? { isRead: false } : {}),
      },
      order: { createdAt: 'DESC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return paginate(items, total, query);
  }

  async unreadCount(userId: string) {
    const count = await this.notificationsRepo.count({
      where: { user: { id: userId }, isRead: false },
    });
    return { count };
  }

  async markRead(id: string, userId: string): Promise<Notifications> {
    
    const notification = await this.notificationsRepo.findOne({
      where: { id, user: { id: userId } },
    });
    if (!notification) {
      throw new NotFoundException(`Notification ${id} not found`);
    }
    notification.isRead = true;
    return this.notificationsRepo.save(notification);
  }

  async markAllRead(userId: string) {
    const result = await this.notificationsRepo.update(
      { user: { id: userId }, isRead: false },
      { isRead: true },
    );
    return { updated: result.affected ?? 0 };
  }
}