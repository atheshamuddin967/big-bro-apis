import { Injectable, Logger } from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { DispatchService } from './dispatch.service';

const DISPATCH_LOOKAHEAD_MINUTES = 30;

@Injectable()
export class ScheduledDispatchService {
  private readonly logger = new Logger(ScheduledDispatchService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dispatchService: DispatchService,
  ) {}

  async dispatchDueBookings(now = new Date()): Promise<{
    scanned: number;
    dispatched: number;
  }> {
    const windowEnd = new Date(
      now.getTime() + DISPATCH_LOOKAHEAD_MINUTES * 60_000,
    );
    const bookings = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.REQUESTED,
        scheduledFor: {
          gte: now,
          lte: windowEnd,
        },
      },
      select: { id: true },
      orderBy: { scheduledFor: 'asc' },
    });

    let dispatched = 0;
    for (const booking of bookings) {
      const claim = await this.prisma.booking.updateMany({
        where: {
          id: booking.id,
          status: BookingStatus.REQUESTED,
        },
        data: { status: BookingStatus.DISPATCHING },
      });
      if (claim.count !== 1) continue;

      try {
        await this.dispatchService.dispatch(booking.id);
        dispatched += 1;
      } catch (error) {
        this.logger.error(
          `Scheduled dispatch failed for booking ${booking.id}`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }

    return { scanned: bookings.length, dispatched };
  }
}
