import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { BookingStatus, UserRole } from '@prisma/client';
import { SosService } from './sos.service';

describe('SosService', () => {
  function harness(status = BookingStatus.IN_PROGRESS) {
    const firedAt = new Date('2026-05-15T09:00:00.000Z');
    const booking = {
      id: 'booking-1',
      userId: 'user-1',
      status,
      user: {
        id: 'user-1',
        fullName: 'Ada User',
        phone: '+2348012345678',
        emergencyContacts: ['+2348099999999'],
      },
    };
    const prisma = {
      booking: {
        findUnique: jest.fn().mockResolvedValue(booking),
      },
      sosEvent: {
        create: jest.fn().mockResolvedValue({
          id: 'sos-1',
          bookingId: 'booking-1',
          userId: 'user-1',
          lat: 6.45,
          lng: 3.39,
          firedAt,
        }),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue({
          id: 'sos-1',
          userId: 'user-1',
          acknowledgedAt: null,
        }),
        update: jest.fn().mockResolvedValue({
          id: 'sos-1',
          userId: 'user-1',
          acknowledgedBy: 'admin-1',
          acknowledgedAt: new Date('2026-05-15T09:01:00.000Z'),
        }),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          emergencyContacts: ['+2348099999999'],
        }),
        update: jest.fn().mockResolvedValue({
          emergencyContacts: ['+2348099999999', '+2348088888888'],
        }),
        findMany: jest.fn().mockResolvedValue([{ id: 'admin-1' }]),
      },
      notification: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const realtime = { emit: jest.fn() };
    const notifications = {
      sendToRole: jest.fn().mockResolvedValue(undefined),
    };
    const twilio = {
      getOnCallNumber: jest.fn().mockReturnValue('+2348000000000'),
      send: jest.fn().mockResolvedValue(undefined),
    };
    return {
      service: new SosService(
        prisma as any,
        realtime as any,
        notifications as any,
        twilio as any,
      ),
      prisma,
      realtime,
      notifications,
      twilio,
    };
  }

  it('fires SOS for an in-progress booking user and fans out', async () => {
    const { service, prisma, realtime, notifications, twilio } = harness();

    await expect(
      service.fire(
        { id: 'user-1', role: UserRole.USER },
        { bookingId: 'booking-1', lat: 6.45, lng: 3.39 },
      ),
    ).resolves.toEqual({
      sosId: 'sos-1',
      firedAt: '2026-05-15T09:00:00.000Z',
    });
    expect(prisma.sosEvent.create).toHaveBeenCalledWith({
      data: {
        bookingId: 'booking-1',
        userId: 'user-1',
        lat: 6.45,
        lng: 3.39,
      },
    });
    expect(realtime.emit).toHaveBeenCalledWith(
      'platform:admin',
      'sos.fired',
      expect.objectContaining({ sosId: 'sos-1', bookingId: 'booking-1' }),
    );
    expect(notifications.sendToRole).toHaveBeenCalledWith(
      UserRole.PLATFORM_ADMIN,
      'sos.fired',
      expect.objectContaining({ sosId: 'sos-1', bookingId: 'booking-1' }),
    );
    expect(twilio.send).toHaveBeenCalledTimes(2);
  });

  it('rejects outside-window calls with SOS_NOT_IN_PROGRESS', async () => {
    const { service, prisma } = harness(BookingStatus.COMPLETED);

    await expect(
      service.fire(
        { id: 'user-1', role: UserRole.USER },
        { bookingId: 'booking-1', lat: 6.45, lng: 3.39 },
      ),
    ).rejects.toMatchObject({
      response: { errorCode: 'SOS_NOT_IN_PROGRESS' },
    });
    expect(prisma.sosEvent.create).not.toHaveBeenCalled();
  });

  it('rejects non-booking users', async () => {
    const { service } = harness();

    await expect(
      service.fire(
        { id: 'other-user', role: UserRole.USER },
        { bookingId: 'booking-1', lat: 6.45, lng: 3.39 },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rate limits repeated SOS calls by user', async () => {
    const { service } = harness();
    await service.fire(
      { id: 'user-1', role: UserRole.USER },
      { bookingId: 'booking-1', lat: 6.45, lng: 3.39 },
    );

    await expect(
      service.fire(
        { id: 'user-1', role: UserRole.USER },
        { bookingId: 'booking-1', lat: 6.45, lng: 3.39 },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('acknowledges SOS and emits to the user room', async () => {
    const { service, prisma, realtime } = harness();

    await expect(service.acknowledge('sos-1', 'admin-1')).resolves.toEqual({
      sosId: 'sos-1',
      acknowledgedBy: 'admin-1',
      acknowledgedAt: '2026-05-15T09:01:00.000Z',
    });
    expect(prisma.sosEvent.update).toHaveBeenCalledWith({
      where: { id: 'sos-1' },
      data: { acknowledgedBy: 'admin-1', acknowledgedAt: expect.any(Date) },
    });
    expect(realtime.emit).toHaveBeenCalledWith('user:user-1', 'sos.ack', {
      sosId: 'sos-1',
      by: 'admin-1',
      at: '2026-05-15T09:01:00.000Z',
    });
  });

  it('returns and updates emergency contacts', async () => {
    const { service, prisma } = harness();

    await expect(service.getEmergencyContacts('user-1')).resolves.toEqual({
      contacts: ['+2348099999999'],
    });
    await expect(
      service.updateEmergencyContacts('user-1', [
        '+2348099999999',
        '+2348099999999',
        '+2348088888888',
      ]),
    ).resolves.toEqual({
      contacts: ['+2348099999999', '+2348088888888'],
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { emergencyContacts: ['+2348099999999', '+2348088888888'] },
      select: { emergencyContacts: true },
    });
  });
});
