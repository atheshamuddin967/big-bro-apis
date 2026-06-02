import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { BookingStatus, UserRole } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from './realtime.service';
import { ChatService } from '../../modules/chat/chat.service';

interface RealtimeJwtPayload {
  sub?: string;
  phone?: string;
  role?: string;
}

type RealtimeSocket = Socket & {
  data: {
    user?: RealtimeUser;
  };
};

interface RealtimeUser {
  id: string;
  role: UserRole;
  guardId?: string;
  companyId?: string;
}

@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: true, credentials: true },
})
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly chat: ChatService,
  ) {}

  afterInit(server: Server): void {
    const ns = server as unknown as { adapter?: unknown; name?: string };
    this.logger.log(
      `Realtime gateway init ${JSON.stringify({
        namespace: ns.name ?? null,
        hasAdapter: !!ns.adapter,
      })}`,
    );
    this.realtime.bind(server);
  }

  handleDisconnect(client: RealtimeSocket): void {
    const user = client.data.user;
    this.logger.log(
      `Realtime client disconnected ${JSON.stringify({
        socketId: client.id,
        userId: user?.id,
        role: user?.role,
        guardId: user?.guardId,
      })}`,
    );
  }

  async handleConnection(client: RealtimeSocket): Promise<void> {
    const user = await this.authenticate(client);
    if (!user) return;

    client.data.user = user;
    await client.join(`user:${user.id}`);
    const joinedRooms = [`user:${user.id}`];

    if (user.role === UserRole.PLATFORM_ADMIN) {
      await client.join('platform:admin');
      joinedRooms.push('platform:admin');
    }
    if (user.guardId) {
      await client.join(`guard:${user.guardId}`);
      joinedRooms.push(`guard:${user.guardId}`);
    }
    if (user.companyId) {
      await client.join(`company:${user.companyId}`);
      joinedRooms.push(`company:${user.companyId}`);
    }
    const actualRooms = Array.from(client.rooms ?? []);
    const adapter = (
      this.server as unknown as {
        adapter?: { rooms?: Map<string, Set<string>> };
      }
    ).adapter;
    const roomMembership = joinedRooms.map((room) => ({
      room,
      size: adapter?.rooms?.get(room)?.size ?? 0,
    }));
    this.logger.log(
      `Realtime client connected ${JSON.stringify({
        socketId: client.id,
        userId: user.id,
        role: user.role,
        guardId: user.guardId,
        companyId: user.companyId,
        joinedRooms,
        actualRooms,
        roomMembership,
      })}`,
    );
  }

  @SubscribeMessage('booking.join')
  async joinBooking(
    @ConnectedSocket() client: RealtimeSocket,
    @MessageBody() body: { bookingId?: string },
  ): Promise<{ ok: true } | { error: { errorCode: string; message: string } }> {
    const user = client.data.user;
    if (!user || !body?.bookingId) {
      return this.rejectJoin(client, 'FORBIDDEN_NOT_PARTICIPANT');
    }

    const allowed = await this.canJoinBooking(user, body.bookingId);
    if (!allowed) {
      return this.rejectJoin(client, 'FORBIDDEN_NOT_PARTICIPANT');
    }

    await client.join(`booking:${body.bookingId}`);
    const adapter = (
      this.server as unknown as {
        adapter?: { rooms?: Map<string, Set<string>> };
      }
    ).adapter;
    const size = adapter?.rooms?.get(`booking:${body.bookingId}`)?.size ?? 0;
    this.logger.log(
      `Realtime booking.join ${JSON.stringify({
        socketId: client.id,
        userId: user.id,
        role: user.role,
        bookingId: body.bookingId,
        roomSize: size,
      })}`,
    );
    return { ok: true };
  }

  @SubscribeMessage('location.update')
  async updateLocation(
    @ConnectedSocket() client: RealtimeSocket,
    @MessageBody()
    body: {
      bookingId?: string;
      lat?: number;
      lng?: number;
      heading?: number;
      at?: string;
    },
  ): Promise<{ ok: true } | { error: { errorCode: string; message: string } }> {
    const user = client.data.user;
    if (!user?.guardId || !body?.bookingId || !this.isValidLocation(body)) {
      return {
        error: {
          errorCode: 'LOCATION_UPDATE_REJECTED',
          message: 'Location update is invalid',
        },
      };
    }

    const booking = await this.prisma.booking.findFirst({
      where: {
        id: body.bookingId,
        status: { in: [BookingStatus.ON_WAY, BookingStatus.IN_PROGRESS] },
        assignments: { some: { guardId: user.guardId } },
      },
      select: { id: true },
    });
    if (!booking) {
      return {
        error: {
          errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
          message: "You're not on this active booking",
        },
      };
    }

    const at = body.at ?? new Date().toISOString();
    await this.prisma.guard.update({
      where: { id: user.guardId },
      data: {
        currentLat: body.lat,
        currentLng: body.lng,
        lastSeenAt: new Date(at),
      },
    });

    this.realtime.emit(`booking:${booking.id}`, 'location.update', {
      bookingId: booking.id,
      lat: body.lat,
      lng: body.lng,
      heading: body.heading ?? 0,
      at,
    });

    return { ok: true };
  }

  @SubscribeMessage('chat.send')
  async sendChat(
    @ConnectedSocket() client: RealtimeSocket,
    @MessageBody() body: { bookingId?: string; content?: string },
  ) {
    const user = client.data.user;
    if (!user || !body?.bookingId || typeof body.content !== 'string') {
      return {
        error: {
          errorCode: 'CHAT_INVALID_CONTENT',
          message: 'Message content is required',
        },
      };
    }
    try {
      return await this.chat.send(user, body.bookingId, body.content);
    } catch (error) {
      return this.toAckError(error);
    }
  }

  @SubscribeMessage('chat.read')
  async readChat(
    @ConnectedSocket() client: RealtimeSocket,
    @MessageBody() body: { bookingId?: string; upTo?: string },
  ) {
    const user = client.data.user;
    if (!user || !body?.bookingId || !body.upTo) {
      return {
        error: {
          errorCode: 'MESSAGE_NOT_FOUND',
          message: 'Message not found',
        },
      };
    }
    try {
      return await this.chat.markRead(user, body.bookingId, body.upTo);
    } catch (error) {
      return this.toAckError(error);
    }
  }

  private async authenticate(
    client: RealtimeSocket,
  ): Promise<RealtimeUser | null> {
    const token = this.extractToken(client);
    if (!token) {
      client.emit('error', {
        errorCode: 'TOKEN_INVALID',
        message: 'Missing realtime auth token',
      });
      client.disconnect(true);
      return null;
    }

    try {
      const payload = await this.jwt.verifyAsync<RealtimeJwtPayload>(token, {
        secret: this.config.get<string>('SUPABASE_JWT_SECRET'),
        algorithms: ['HS256'],
      });
      if (!payload.sub) throw new Error('missing sub');

      const role = payload.role as UserRole | undefined;
      if (!role || !Object.values(UserRole).includes(role)) {
        throw new Error('unknown role');
      }

      const user = { id: payload.sub, role };
      if (role === UserRole.GUARD) {
        const guard = await this.prisma.guard.findUnique({
          where: { userId: payload.sub },
          select: { id: true, companyId: true },
        });
        return { ...user, guardId: guard?.id, companyId: guard?.companyId };
      }
      if (role === UserRole.COMPANY_ADMIN) {
        const admin = await this.prisma.companyAdminUser.findUnique({
          where: { userId: payload.sub },
          select: { companyId: true },
        });
        return { ...user, companyId: admin?.companyId };
      }
      return user;
    } catch {
      client.emit('error', {
        errorCode: 'TOKEN_INVALID',
        message: 'Invalid realtime auth token',
      });
      client.disconnect(true);
      return null;
    }
  }

  private extractToken(client: Socket): string | undefined {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.length > 0) return authToken;

    const header = client.handshake.headers.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      return header.slice('Bearer '.length);
    }
    return undefined;
  }

  private async canJoinBooking(
    user: RealtimeUser,
    bookingId: string,
  ): Promise<boolean> {
    if (user.role === UserRole.PLATFORM_ADMIN) return true;

    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: {
        userId: true,
        requestedCompanyId: true,
        assignments: {
          select: {
            guardId: true,
            guard: { select: { companyId: true } },
          },
        },
      },
    });
    if (!booking) return false;

    if (user.role === UserRole.USER) return booking.userId === user.id;
    if (user.role === UserRole.GUARD) {
      return booking.assignments.some((item) => item.guardId === user.guardId);
    }
    if (user.role === UserRole.COMPANY_ADMIN) {
      return (
        booking.requestedCompanyId === user.companyId ||
        booking.assignments.some(
          (item) => item.guard.companyId === user.companyId,
        )
      );
    }
    return false;
  }

  private isValidLocation(body: {
    bookingId?: string;
    lat?: number;
    lng?: number;
    heading?: number;
    at?: string;
  }): body is {
    bookingId?: string;
    lat: number;
    lng: number;
    heading?: number;
    at?: string;
  } {
    return (
      typeof body.lat === 'number' &&
      typeof body.lng === 'number' &&
      Number.isFinite(body.lat) &&
      Number.isFinite(body.lng) &&
      body.lat >= -90 &&
      body.lat <= 90 &&
      body.lng >= -180 &&
      body.lng <= 180
    );
  }

  private rejectJoin(
    client: RealtimeSocket,
    errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
  ): { error: { errorCode: string; message: string } } {
    const error = { errorCode, message: "You're not on this booking" };
    client.emit('error', error);
    client.disconnect(true);
    return { error };
  }

  private toAckError(error: unknown): {
    error: { errorCode: string; message: string };
  } {
    const response =
      typeof error === 'object' && error && 'getResponse' in error
        ? (error as { getResponse: () => unknown }).getResponse()
        : null;
    if (typeof response === 'object' && response && 'errorCode' in response) {
      return {
        error: {
          errorCode: String((response as { errorCode: unknown }).errorCode),
          message: String(
            (response as { message?: unknown }).message ?? 'Request failed',
          ),
        },
      };
    }
    return {
      error: {
        errorCode: 'CHAT_BOOKING_NOT_ACTIVE',
        message: 'Chat is closed for this booking',
      },
    };
  }
}
