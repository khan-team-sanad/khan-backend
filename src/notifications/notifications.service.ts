import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { NotificationType } from '../common/enums/notification_type.js';
import { NotificationsGateway } from './notifications.gateway.js';
import { PrismaService } from '../prisma/prisma.service.js';

type NotificationContent = {
  type: NotificationType;
  title: string;
  message: string;
  data?: Prisma.InputJsonValue;
};

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
  ) {}

  async createNotification(userId: number, content: NotificationContent) {
    const notification = await this.prisma.notification.create({
      data: {
        userId,
        type: content.type,
        title: content.title,
        message: content.message,
        ...(content.data !== undefined && { data: content.data }),
      },
    });
    this.gateway.emitToUser(userId, notification);
    return notification;
  }

  async notifyMany(userIds: number[], content: NotificationContent) {
    const ids = [...new Set(userIds)];
    if (ids.length === 0) return [];

    const notifications = await this.prisma.notification.createManyAndReturn({
      data: ids.map((userId) => ({
        userId,
        type: content.type,
        title: content.title,
        message: content.message,
        ...(content.data !== undefined && { data: content.data }),
      })),
    });
    for (const notification of notifications) {
      this.gateway.emitToUser(notification.userId, notification);
    }
    return notifications;
  }

  getMyNotifications(userId: number) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markAsRead(userId: number, notificationId: string) {
    const { count } = await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true },
    });
    if (count === 0) throw new NotFoundException('الإشعار غير موجود');

    return this.prisma.notification.findUniqueOrThrow({
      where: { id: notificationId },
    });
  }

  markAllAsRead(userId: number) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }
}
