import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import { RealtimeGateway } from './realtime.gateway';

const secret = 'test-secret';

function client(token?: string) {
  return {
    handshake: {
      auth: token ? { token } : {},
      headers: {},
    },
    data: {},
    join: jest.fn(),
    emit: jest.fn(),
    disconnect: jest.fn(),
  };
}

describe('RealtimeGateway', () => {
  const jwt = new JwtService();
  const config = { get: jest.fn(() => secret) } as unknown as ConfigService;
  const realtime = { bind: jest.fn() };

  it('authenticates a socket and auto-joins role rooms', async () => {
    const prisma = {
      guard: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'guard-1',
          companyId: 'company-1',
        }),
      },
      companyAdminUser: { findUnique: jest.fn() },
      booking: { findUnique: jest.fn() },
    };
    const gateway = new RealtimeGateway(
      config,
      jwt,
      prisma as any,
      realtime as any,
      {} as any,
    );
    const token = jwt.sign(
      { sub: 'user-1', phone: '+15550000000', role: UserRole.GUARD },
      { secret },
    );
    const socket = client(token);

    await gateway.handleConnection(socket as any);

    expect(socket.data.user).toMatchObject({
      id: 'user-1',
      role: UserRole.GUARD,
      guardId: 'guard-1',
    });
    expect(socket.join).toHaveBeenCalledWith('user:user-1');
    expect(socket.join).toHaveBeenCalledWith('guard:guard-1');
    expect(socket.join).toHaveBeenCalledWith('company:company-1');
  });

  it('disconnects sockets with invalid auth tokens', async () => {
    const gateway = new RealtimeGateway(
      config,
      jwt,
      {} as any,
      realtime as any,
      {} as any,
    );
    const socket = client('bad-token');

    await gateway.handleConnection(socket as any);

    expect(socket.emit).toHaveBeenCalledWith('error', {
      errorCode: 'TOKEN_INVALID',
      message: 'Invalid realtime auth token',
    });
    expect(socket.disconnect).toHaveBeenCalledWith(true);
  });

  it('allows a booking participant to join booking room', async () => {
    const prisma = {
      booking: {
        findUnique: jest.fn().mockResolvedValue({
          userId: 'user-1',
          requestedCompanyId: null,
          assignments: [],
        }),
      },
    };
    const gateway = new RealtimeGateway(
      config,
      jwt,
      prisma as any,
      realtime as any,
      {} as any,
    );
    const socket = client() as any;
    socket.data.user = { id: 'user-1', role: UserRole.USER };

    await expect(
      gateway.joinBooking(socket, { bookingId: 'booking-1' }),
    ).resolves.toEqual({ ok: true });
    expect(socket.join).toHaveBeenCalledWith('booking:booking-1');
  });

  it('rejects an unauthorized booking join and closes the socket', async () => {
    const prisma = {
      booking: {
        findUnique: jest.fn().mockResolvedValue({
          userId: 'other-user',
          requestedCompanyId: null,
          assignments: [],
        }),
      },
    };
    const gateway = new RealtimeGateway(
      config,
      jwt,
      prisma as any,
      realtime as any,
      {} as any,
    );
    const socket = client() as any;
    socket.data.user = { id: 'user-1', role: UserRole.USER };

    await expect(
      gateway.joinBooking(socket, { bookingId: 'booking-1' }),
    ).resolves.toEqual({
      error: {
        errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
        message: "You're not on this booking",
      },
    });
    expect(socket.disconnect).toHaveBeenCalledWith(true);
  });

  it('persists and rebroadcasts active assigned guard location updates', async () => {
    const realtimeEmit = jest.fn();
    const prisma = {
      booking: {
        findFirst: jest.fn().mockResolvedValue({ id: 'booking-1' }),
      },
      guard: {
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const gateway = new RealtimeGateway(
      config,
      jwt,
      prisma as any,
      { bind: jest.fn(), emit: realtimeEmit } as any,
      {} as any,
    );
    const socket = client() as any;
    socket.data.user = {
      id: 'guard-user-1',
      role: UserRole.GUARD,
      guardId: 'guard-1',
    };

    await expect(
      gateway.updateLocation(socket, {
        bookingId: 'booking-1',
        lat: 6.5244,
        lng: 3.3792,
        heading: 90,
        at: '2026-05-14T10:00:00.000Z',
      }),
    ).resolves.toEqual({ ok: true });

    expect(prisma.booking.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'booking-1',
        status: { in: ['ON_WAY', 'IN_PROGRESS'] },
        assignments: { some: { guardId: 'guard-1' } },
      },
      select: { id: true },
    });
    expect(prisma.guard.update).toHaveBeenCalledWith({
      where: { id: 'guard-1' },
      data: {
        currentLat: 6.5244,
        currentLng: 3.3792,
        lastSeenAt: new Date('2026-05-14T10:00:00.000Z'),
      },
    });
    expect(realtimeEmit).toHaveBeenCalledWith(
      'booking:booking-1',
      'location.update',
      {
        bookingId: 'booking-1',
        lat: 6.5244,
        lng: 3.3792,
        heading: 90,
        at: '2026-05-14T10:00:00.000Z',
      },
    );
  });

  it('rejects location updates from unassigned guards', async () => {
    const prisma = {
      booking: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      guard: {
        update: jest.fn(),
      },
    };
    const gateway = new RealtimeGateway(
      config,
      jwt,
      prisma as any,
      realtime as any,
      {} as any,
    );
    const socket = client() as any;
    socket.data.user = {
      id: 'guard-user-1',
      role: UserRole.GUARD,
      guardId: 'guard-1',
    };

    await expect(
      gateway.updateLocation(socket, {
        bookingId: 'booking-1',
        lat: 6.5244,
        lng: 3.3792,
      }),
    ).resolves.toEqual({
      error: {
        errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
        message: "You're not on this active booking",
      },
    });
    expect(prisma.guard.update).not.toHaveBeenCalled();
  });

  it('acks chat.send through the shared chat service', async () => {
    const chat = {
      send: jest.fn().mockResolvedValue({
        message: { id: 'message-1', content: 'Hello' },
      }),
    };
    const gateway = new RealtimeGateway(
      config,
      jwt,
      {} as any,
      realtime as any,
      chat as any,
    );
    const socket = client() as any;
    socket.data.user = { id: 'user-1', role: UserRole.USER };

    await expect(
      gateway.sendChat(socket, {
        bookingId: 'booking-1',
        content: 'Hello',
      }),
    ).resolves.toEqual({ message: { id: 'message-1', content: 'Hello' } });
    expect(chat.send).toHaveBeenCalledWith(
      socket.data.user,
      'booking-1',
      'Hello',
    );
  });

  it('returns socket ack error when chat.send is closed', async () => {
    const chat = {
      send: jest.fn().mockRejectedValue({
        getResponse: () => ({
          errorCode: 'CHAT_BOOKING_NOT_ACTIVE',
          message: 'Chat is closed for this booking',
        }),
      }),
    };
    const gateway = new RealtimeGateway(
      config,
      jwt,
      {} as any,
      realtime as any,
      chat as any,
    );
    const socket = client() as any;
    socket.data.user = { id: 'user-1', role: UserRole.USER };

    await expect(
      gateway.sendChat(socket, {
        bookingId: 'booking-1',
        content: 'Late',
      }),
    ).resolves.toEqual({
      error: {
        errorCode: 'CHAT_BOOKING_NOT_ACTIVE',
        message: 'Chat is closed for this booking',
      },
    });
  });
});
