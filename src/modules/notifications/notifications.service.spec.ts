import { UserRole } from '@prisma/client';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  function harness() {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          phone: '+2348012345678',
          expoPushTokens: ['ExponentPushToken[old]'],
        }),
        update: jest.fn().mockResolvedValue({
          expoPushTokens: ['ExponentPushToken[old]', 'ExponentPushToken[new]'],
        }),
        findMany: jest.fn().mockResolvedValue([{ id: 'admin-1' }]),
      },
      notification: {
        create: jest.fn().mockResolvedValue({
          id: 'notification-1',
          userId: 'user-1',
          type: 'dispatch.offer',
        }),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn().mockResolvedValue({ id: 'notification-1' }),
      },
      platformConfig: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    };
    const push = { send: jest.fn().mockResolvedValue(undefined) };
    const sms = { send: jest.fn().mockResolvedValue(undefined) };
    const email = { send: jest.fn().mockResolvedValue(undefined) };
    return {
      service: new NotificationsService(
        prisma as any,
        push as any,
        sms as any,
        email as any,
      ),
      prisma,
      push,
      sms,
      email,
    };
  }

  it('persists push tokens without duplicating existing tokens', async () => {
    const { service, prisma } = harness();

    await service.registerPushToken('user-1', 'ExponentPushToken[new]');
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: {
        expoPushTokens: ['ExponentPushToken[old]', 'ExponentPushToken[new]'],
      },
      select: { expoPushTokens: true },
    });
  });

  it('sends default push notifications and persists in-app records', async () => {
    const { service, prisma, push, sms } = harness();

    await service.send('user-1', 'dispatch.offer', { bookingId: 'booking-1' });
    expect(prisma.notification.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        type: 'dispatch.offer',
        payload: { bookingId: 'booking-1' },
      },
    });
    expect(push.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'ExponentPushToken[old]',
        title: 'New dispatch offer',
      }),
    );
    expect(sms.send).not.toHaveBeenCalled();
  });

  it('uses configured channel matrix for critical SOS delivery', async () => {
    const { service, prisma, push, sms } = harness();
    prisma.platformConfig.findUnique.mockResolvedValueOnce({
      value: { 'sos.fired': ['push', 'sms'] },
    });

    await service.send('user-1', 'sos.fired', { bookingId: 'booking-1' });
    expect(push.send).toHaveBeenCalled();
    expect(sms.send).toHaveBeenCalledWith({
      to: '+2348012345678',
      message: 'SOS fired for booking booking-1',
    });
  });

  it('does not block remaining channels when one adapter fails', async () => {
    const { service, prisma, push, sms } = harness();
    prisma.platformConfig.findUnique.mockResolvedValueOnce({
      value: { 'sos.fired': ['push', 'sms'] },
    });
    push.send.mockRejectedValueOnce(new Error('push down'));

    await expect(
      service.send('user-1', 'sos.fired', { bookingId: 'booking-1' }),
    ).resolves.toEqual(expect.objectContaining({ id: 'notification-1' }));
    expect(sms.send).toHaveBeenCalledWith({
      to: '+2348012345678',
      message: 'SOS fired for booking booking-1',
    });
  });

  it('sends notifications to every user with a role', async () => {
    const { service, prisma } = harness();

    await service.sendToRole(UserRole.PLATFORM_ADMIN, 'sos.fired', {
      bookingId: 'booking-1',
    });
    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { role: UserRole.PLATFORM_ADMIN },
      select: { id: true },
    });
    expect(prisma.notification.create).toHaveBeenCalledWith({
      data: {
        userId: 'admin-1',
        type: 'sos.fired',
        payload: { bookingId: 'booking-1' },
      },
    });
  });
});
