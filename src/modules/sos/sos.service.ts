import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RealtimeService } from '../../common/realtime/realtime.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TwilioAdapter } from '../notifications/notification-adapters';
import type { FireSosDto } from './dto/fire-sos.dto';

const SOS_RATE_LIMIT_MS = 10_000;

export interface SosActor {
  id: string;
  role: UserRole;
}

@Injectable()
export class SosService {
  private readonly lastFireByUser = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly notifications: NotificationsService,
    private readonly twilio: TwilioAdapter,
  ) {}

  async fire(actor: SosActor, dto: FireSosDto) {
    if (actor.role !== UserRole.USER) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN',
        message: 'Only booking users can fire SOS',
      });
    }
    this.assertRateLimit(actor.id);

    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      select: {
        id: true,
        userId: true,
        status: true,
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            emergencyContacts: true,
          },
        },
      },
    });
    if (!booking) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Booking not found',
      });
    }
    if (booking.userId !== actor.id) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
        message: "You're not on this booking",
      });
    }
    if (booking.status !== BookingStatus.IN_PROGRESS) {
      throw new BadRequestException({
        errorCode: 'SOS_NOT_IN_PROGRESS',
        message: 'SOS only available during active trip',
      });
    }

    const sos = await this.prisma.sosEvent.create({
      data: {
        bookingId: dto.bookingId,
        userId: actor.id,
        lat: dto.lat,
        lng: dto.lng,
      },
    });

    const payload = {
      sosId: sos.id,
      bookingId: dto.bookingId,
      userId: actor.id,
      userName: booking.user.fullName,
      phone: booking.user.phone,
      lat: dto.lat,
      lng: dto.lng,
      firedAt: sos.firedAt.toISOString(),
    };

    this.realtime.emit('platform:admin', 'sos.fired', payload);
    await this.notifications.sendToRole(
      UserRole.PLATFORM_ADMIN,
      'sos.fired',
      payload,
    );
    await this.notifySmsContacts(booking.user.emergencyContacts, payload);

    return { sosId: sos.id, firedAt: payload.firedAt };
  }

  async listForPlatform(status: 'open' | 'acknowledged' = 'open') {
    const events = await this.prisma.sosEvent.findMany({
      where:
        status === 'open'
          ? { acknowledgedAt: null }
          : { acknowledgedAt: { not: null } },
      orderBy: { firedAt: 'desc' },
      take: 100,
      include: {
        user: { select: { id: true, fullName: true, phone: true } },
        booking: { select: { id: true, status: true } },
      },
    });
    return events.map((event) => ({
      id: event.id,
      bookingId: event.bookingId,
      userId: event.userId,
      userName: event.user.fullName,
      phone: event.user.phone,
      bookingStatus: event.booking.status,
      lat: event.lat,
      lng: event.lng,
      firedAt: event.firedAt.toISOString(),
      acknowledgedBy: event.acknowledgedBy,
      acknowledgedAt: event.acknowledgedAt?.toISOString() ?? null,
    }));
  }

  async getEmergencyContacts(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { emergencyContacts: true },
    });
    if (!user) {
      throw new NotFoundException({
        errorCode: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }
    return { contacts: this.parseEmergencyContacts(user.emergencyContacts) };
  }

  async updateEmergencyContacts(userId: string, contacts: string[]) {
    const uniqueContacts = [
      ...new Set(contacts.map((contact) => contact.trim())),
    ];
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { emergencyContacts: uniqueContacts },
      select: { emergencyContacts: true },
    });
    return { contacts: this.parseEmergencyContacts(user.emergencyContacts) };
  }

  async acknowledge(sosId: string, actorUserId: string) {
    const event = await this.prisma.sosEvent.findUnique({
      where: { id: sosId },
      select: { id: true, userId: true, acknowledgedAt: true },
    });
    if (!event) {
      throw new NotFoundException({
        errorCode: 'SOS_NOT_FOUND',
        message: 'SOS event not found',
      });
    }
    if (event.acknowledgedAt) {
      return {
        sosId: event.id,
        acknowledgedBy: actorUserId,
        acknowledgedAt: event.acknowledgedAt.toISOString(),
      };
    }

    const updated = await this.prisma.sosEvent.update({
      where: { id: sosId },
      data: { acknowledgedBy: actorUserId, acknowledgedAt: new Date() },
    });
    const payload = {
      sosId,
      by: actorUserId,
      at: updated.acknowledgedAt?.toISOString() ?? new Date().toISOString(),
    };
    this.realtime.emit(`user:${event.userId}`, 'sos.ack', payload);
    return {
      sosId,
      acknowledgedBy: actorUserId,
      acknowledgedAt: payload.at,
    };
  }

  private assertRateLimit(userId: string) {
    const now = Date.now();
    const last = this.lastFireByUser.get(userId) ?? 0;
    if (now - last < SOS_RATE_LIMIT_MS) {
      throw new BadRequestException({
        errorCode: 'SOS_RATE_LIMITED',
        message: 'SOS was already fired recently',
      });
    }
    this.lastFireByUser.set(userId, now);
  }

  private async notifySmsContacts(
    emergencyContacts: Prisma.JsonValue,
    payload: { bookingId: string; userName: string; lat: number; lng: number },
  ) {
    const contacts = this.parseEmergencyContacts(emergencyContacts);
    const onCall = this.twilio.getOnCallNumber();
    const recipients = [...contacts, ...(onCall ? [onCall] : [])];
    const message = `BigBros SOS: ${payload.userName} needs help on booking ${payload.bookingId} at ${payload.lat},${payload.lng}.`;
    await Promise.all(
      recipients.map((to) => this.twilio.send({ to, message })),
    );
  }

  private parseEmergencyContacts(value: Prisma.JsonValue) {
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : [];
  }
}
