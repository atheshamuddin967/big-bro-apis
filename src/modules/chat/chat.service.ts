import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../users/prisma.service';

@Injectable()
export class ChatService {
  constructor(private prisma: PrismaService) {}

  async getMessages(params: {
    userId?: string;
    bookingId?: string;
    senderId?: string;
    receiverId?: string;
    skip?: number;
    take?: number;
  }) {
    const { userId, bookingId, senderId, receiverId, skip, take } = params;

    return this.prisma.message.findMany({
      skip,
      take,
      where: {
        bookingId,
        OR: [
          { senderId, receiverId },
          { senderId: receiverId, receiverId: senderId },
        ],
      },
      include: {
        sender: {
          select: { id: true, fullName: true, avatarUrl: true },
        },
        receiver: {
          select: { id: true, fullName: true, avatarUrl: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async sendMessage(data: {
    content: string;
    senderId: string;
    receiverId: string;
    bookingId?: string;
    type?: string;
  }) {
    return this.prisma.message.create({
      data: {
        ...data,
        type: data.type || 'TEXT',
      },
    });
  }

  async markAsRead(messageId: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!message) {
      throw new NotFoundException(`Message with ID ${messageId} not found`);
    }
    return this.prisma.message.update({
      where: { id: messageId },
      data: { isRead: true },
    });
  }
}
