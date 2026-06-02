import { Injectable } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  EmailAdapter,
  ExpoPushAdapter,
  TwilioAdapter,
} from './notification-adapters';

const CHANNEL_CONFIG_KEY = 'notifications.channels';

type Channel = 'push' | 'sms' | 'email';
type ChannelMatrix = Record<string, Channel[]>;

const DEFAULT_CHANNELS: ChannelMatrix = {
  'sos.fired': ['push', 'sms', 'email'],
  'dispatch.offer': ['push'],
  'company.verification-needed': ['push', 'email'],
  'guard.verification-needed': ['push', 'email'],
};

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: ExpoPushAdapter,
    private readonly sms: TwilioAdapter,
    private readonly email: EmailAdapter,
  ) {}

  async registerPushToken(userId: string, token: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { expoPushTokens: true },
    });
    const tokens = new Set(user?.expoPushTokens ?? []);
    tokens.add(token);
    return this.prisma.user.update({
      where: { id: userId },
      data: { expoPushTokens: [...tokens] },
      select: { expoPushTokens: true },
    });
  }

  async removePushToken(userId: string, token: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { expoPushTokens: true },
    });
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        expoPushTokens: (user?.expoPushTokens ?? []).filter(
          (item) => item !== token,
        ),
      },
      select: { expoPushTokens: true },
    });
  }

  async list(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { sentAt: 'desc' },
      take: 100,
    });
  }

  async markRead(userId: string, notificationId: string) {
    return this.prisma.notification.update({
      where: { id: notificationId, userId },
      data: { readAt: new Date() },
    });
  }

  async send(
    userId: string,
    eventType: string,
    payload: Record<string, unknown>,
  ) {
    const notification = await this.prisma.notification.create({
      data: {
        userId,
        type: eventType,
        payload: payload as Prisma.InputJsonValue,
      },
    });
    const channels = await this.channelsFor(eventType);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        phone: true,
        expoPushTokens: true,
      },
    });
    if (!user) return notification;

    await Promise.allSettled([
      ...(channels.includes('push')
        ? user.expoPushTokens.map((token) =>
            this.push.send({
              to: token,
              title: this.titleFor(eventType),
              body: this.bodyFor(eventType, payload),
              data: { eventType, notificationId: notification.id, ...payload },
            }),
          )
        : []),
      ...(channels.includes('sms')
        ? [
            this.sms.send({
              to: user.phone,
              message: this.bodyFor(eventType, payload),
            }),
          ]
        : []),
      ...(channels.includes('email') && typeof payload['email'] === 'string'
        ? [
            this.email.send({
              to: payload['email'],
              subject: this.titleFor(eventType),
              body: this.bodyFor(eventType, payload),
            }),
          ]
        : []),
    ]);

    return notification;
  }

  async sendToRole(
    role: UserRole,
    eventType: string,
    payload: Record<string, unknown>,
  ) {
    const users = await this.prisma.user.findMany({
      where: { role },
      select: { id: true },
    });
    await Promise.all(
      users.map((user) => this.send(user.id, eventType, payload)),
    );
  }

  async sendEmail(
    to: string,
    eventType: string,
    payload: Record<string, unknown>,
  ) {
    await this.email.send({
      to,
      subject: this.titleFor(eventType),
      body: this.bodyFor(eventType, payload),
    });
  }

  async channelsFor(eventType: string) {
    const config = await this.prisma.platformConfig.findUnique({
      where: { key: CHANNEL_CONFIG_KEY },
      select: { value: true },
    });
    const matrix = this.parseMatrix(config?.value);
    return matrix[eventType] ?? ['push'];
  }

  private parseMatrix(value: Prisma.JsonValue | undefined): ChannelMatrix {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return DEFAULT_CHANNELS;
    }
    return { ...DEFAULT_CHANNELS, ...(value as ChannelMatrix) };
  }

  private titleFor(eventType: string) {
    if (eventType === 'sos.fired') return 'SOS fired';
    if (eventType === 'dispatch.offer') return 'New dispatch offer';
    if (eventType === 'company.verification-needed')
      return 'Company verification needed';
    if (eventType === 'guard.verification-needed')
      return 'Guard verification needed';
    return 'BigBros notification';
  }

  private bodyFor(eventType: string, payload: Record<string, unknown>) {
    if (eventType === 'sos.fired') {
      return `SOS fired for booking ${String(payload.bookingId ?? '')}`;
    }
    return JSON.stringify(payload);
  }
}
