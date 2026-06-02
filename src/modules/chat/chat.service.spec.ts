import { ForbiddenException } from '@nestjs/common';
import { BookingStatus, UserRole } from '@prisma/client';
import { ChatService } from './chat.service';

describe('ChatService', () => {
  function harness(status = BookingStatus.IN_PROGRESS) {
    const booking = {
      id: 'booking-1',
      userId: 'user-1',
      status,
      requestedCompanyId: null,
      assignments: [
        {
          guard: {
            userId: 'guard-user-1',
            companyId: 'company-1',
          },
        },
      ],
    };
    const prisma = {
      booking: {
        findUnique: jest.fn().mockResolvedValue(booking),
      },
      message: {
        create: jest.fn((args) =>
          Promise.resolve({
            id: 'message-1',
            bookingId: args.data.bookingId,
            senderUserId: args.data.senderUserId,
            content: args.data.content,
            sentAt: new Date('2026-05-14T10:00:00.000Z'),
            readAt: null,
            sender: { role: UserRole.USER },
          }),
        ),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'message-1',
            bookingId: 'booking-1',
            senderUserId: 'user-1',
            content: 'Hello',
            sentAt: new Date('2026-05-14T10:00:00.000Z'),
            readAt: null,
            sender: { role: UserRole.USER },
          },
        ]),
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      companyAdminUser: { findUnique: jest.fn() },
    };
    const realtime = { emit: jest.fn() };
    return {
      service: new ChatService(prisma as any, realtime as any),
      prisma,
      realtime,
    };
  }

  it('persists and rebroadcasts active booking messages', async () => {
    const { service, prisma, realtime } = harness();

    await expect(
      service.send(
        { id: 'user-1', role: UserRole.USER },
        'booking-1',
        '  Hello guard  ',
      ),
    ).resolves.toEqual({
      message: expect.objectContaining({
        id: 'message-1',
        bookingId: 'booking-1',
        senderRole: 'USER',
        content: 'Hello guard',
      }),
    });
    expect(prisma.message.create).toHaveBeenCalledWith({
      data: {
        bookingId: 'booking-1',
        senderUserId: 'user-1',
        content: 'Hello guard',
      },
      include: { sender: { select: { role: true } } },
    });
    expect(realtime.emit).toHaveBeenCalledWith(
      'booking:booking-1',
      'chat.message',
      expect.objectContaining({ content: 'Hello guard' }),
    );
  });

  it('rejects sending after booking completion', async () => {
    const { service, prisma, realtime } = harness(BookingStatus.COMPLETED);

    await expect(
      service.send({ id: 'user-1', role: UserRole.USER }, 'booking-1', 'late'),
    ).rejects.toMatchObject({
      response: { errorCode: 'CHAT_BOOKING_NOT_ACTIVE' },
    });
    expect(prisma.message.create).not.toHaveBeenCalled();
    expect(realtime.emit).not.toHaveBeenCalled();
  });

  it('returns paged history oldest to newest', async () => {
    const { service, prisma } = harness();
    prisma.message.findMany.mockResolvedValueOnce([
      {
        id: 'newer',
        bookingId: 'booking-1',
        senderUserId: 'guard-user-1',
        content: 'Newer',
        sentAt: new Date('2026-05-14T10:01:00.000Z'),
        readAt: null,
        sender: { role: UserRole.GUARD },
      },
      {
        id: 'older',
        bookingId: 'booking-1',
        senderUserId: 'user-1',
        content: 'Older',
        sentAt: new Date('2026-05-14T10:00:00.000Z'),
        readAt: null,
        sender: { role: UserRole.USER },
      },
    ]);

    await expect(
      service.history({ id: 'user-1', role: UserRole.USER }, 'booking-1', {
        limit: 1,
      }),
    ).resolves.toEqual({
      messages: [expect.objectContaining({ id: 'newer', senderRole: 'GUARD' })],
      hasMore: true,
    });
  });

  it('marks messages from the other participant as read', async () => {
    const { service, prisma } = harness();
    prisma.message.findFirst.mockResolvedValueOnce({
      sentAt: new Date('2026-05-14T10:00:00.000Z'),
    });

    await expect(
      service.markRead(
        { id: 'user-1', role: UserRole.USER },
        'booking-1',
        'message-1',
      ),
    ).resolves.toEqual({ ok: true });
    expect(prisma.message.updateMany).toHaveBeenCalledWith({
      where: {
        bookingId: 'booking-1',
        senderUserId: { not: 'user-1' },
        sentAt: { lte: new Date('2026-05-14T10:00:00.000Z') },
        readAt: null,
      },
      data: { readAt: expect.any(Date) },
    });
  });

  it('rejects non-participants', async () => {
    const { service } = harness();

    await expect(
      service.history(
        { id: 'other-user', role: UserRole.USER },
        'booking-1',
        {},
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
