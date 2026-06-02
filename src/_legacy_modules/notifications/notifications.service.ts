import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../users/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  async findAll(
    userId: string,
    params: { skip?: number; take?: number; isRead?: boolean },
  ) {
    const { skip, take, isRead } = params;
    return this.prisma.notification.findMany({
      skip,
      take,
      where: {
        userId,
        isRead,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markAsRead(notificationId: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!notification) {
      throw new NotFoundException(
        `Notification with ID ${notificationId} not found`,
      );
    }
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  async getUnreadCount(userId: string) {
    return this.prisma.notification.count({
      where: { userId, isRead: false },
    });
  }

  async create(data: {
    userId: string;
    title: string;
    body: string;
    type?: string;
  }) {
    return this.prisma.notification.create({ data });
  }
}
