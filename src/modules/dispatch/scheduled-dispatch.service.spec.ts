import { BookingStatus } from '@prisma/client';
import { ScheduledDispatchService } from './scheduled-dispatch.service';

describe('ScheduledDispatchService', () => {
  it('finds bookings scheduled within 30 minutes and dispatches claimed rows', async () => {
    const prisma = {
      booking: {
        findMany: jest.fn().mockResolvedValue([{ id: 'booking-1' }]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const dispatch = { dispatch: jest.fn().mockResolvedValue({}) };
    const service = new ScheduledDispatchService(
      prisma as any,
      dispatch as any,
    );
    const now = new Date('2026-05-13T10:00:00.000Z');

    await expect(service.dispatchDueBookings(now)).resolves.toEqual({
      scanned: 1,
      dispatched: 1,
    });
    expect(prisma.booking.findMany).toHaveBeenCalledWith({
      where: {
        status: BookingStatus.REQUESTED,
        scheduledFor: {
          gte: now,
          lte: new Date('2026-05-13T10:30:00.000Z'),
        },
      },
      select: { id: true },
      orderBy: { scheduledFor: 'asc' },
    });
    expect(prisma.booking.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'booking-1',
        status: BookingStatus.REQUESTED,
      },
      data: { status: BookingStatus.DISPATCHING },
    });
    expect(dispatch.dispatch).toHaveBeenCalledWith('booking-1');
  });

  it('does not dispatch the same booking twice when claim fails', async () => {
    const prisma = {
      booking: {
        findMany: jest.fn().mockResolvedValue([{ id: 'booking-1' }]),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const dispatch = { dispatch: jest.fn() };
    const service = new ScheduledDispatchService(
      prisma as any,
      dispatch as any,
    );

    await expect(
      service.dispatchDueBookings(new Date('2026-05-13T10:00:00.000Z')),
    ).resolves.toEqual({ scanned: 1, dispatched: 0 });
    expect(dispatch.dispatch).not.toHaveBeenCalled();
  });
});
