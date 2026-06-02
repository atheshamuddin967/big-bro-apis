import { randomUUID } from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  BookingStatus,
  PaymentStatus,
  Prisma,
  ServiceType,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RealtimeService } from '../../common/realtime/realtime.service';
import { DispatchService } from '../dispatch/dispatch.service';
import { PAYMENT_ERROR_CODES } from '../payments/payment-errors';
import { PaymentsService } from '../payments/payments.service';
import { PricingService } from '../pricing/pricing.service';
import type { BookingPricingSnapshotDto } from '../pricing/dto/booking-pricing-snapshot.dto';
import { AssignVehicleDto } from './dto/assign-vehicle.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { QuoteBookingRequestDto } from './dto/quote-booking-request.dto';
import { ExtendBookingDto } from './dto/extend-booking.dto';
import { RespondExtensionDto } from './dto/respond-extension.dto';

const VEHICLE_ASSIGNMENT_LOCKED_STATUSES = new Set<BookingStatus>([
  BookingStatus.ON_WAY,
  BookingStatus.IN_PROGRESS,
  BookingStatus.COMPLETED,
  BookingStatus.CANCELLED,
  BookingStatus.FAILED_NO_GUARDS,
]);

const ACTIVE_STATUSES = new Set<BookingStatus>([
  BookingStatus.ACCEPTED,
  BookingStatus.VEHICLE_ASSIGNED,
  BookingStatus.ON_WAY,
  BookingStatus.IN_PROGRESS,
]);

const TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  [BookingStatus.REQUESTED]: [
    BookingStatus.DISPATCHING,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.DISPATCHING]: [
    BookingStatus.ACCEPTED,
    BookingStatus.CANCELLED,
    BookingStatus.FAILED_NO_GUARDS,
  ],
  [BookingStatus.ACCEPTED]: [
    BookingStatus.VEHICLE_ASSIGNED,
    BookingStatus.ON_WAY,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.VEHICLE_ASSIGNED]: [
    BookingStatus.ON_WAY,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.ON_WAY]: [BookingStatus.IN_PROGRESS, BookingStatus.CANCELLED],
  [BookingStatus.IN_PROGRESS]: [
    BookingStatus.COMPLETED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.COMPLETED]: [],
  [BookingStatus.CANCELLED]: [],
  [BookingStatus.FAILED_NO_GUARDS]: [],
};

type PendingExtension = {
  extraMinutes: number;
  requestedAt: string;
  expiresAt: string;
};

type PaymentMetadata = Prisma.JsonObject & {
  pendingExtension?: PendingExtension;
};

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    private readonly pricingService: PricingService,
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly payments: PaymentsService,
    private readonly dispatchService: DispatchService,
  ) {}

  async quote(
    dto: QuoteBookingRequestDto,
    actor?: { id: string; role?: UserRole },
  ): Promise<BookingPricingSnapshotDto> {
    const startedAt = Date.now();
    console.log('[BookingsService] quote requested', {
      userId: actor?.id,
      role: actor?.role,
      tierCode: dto.tierCode,
      vehicleCategoryCode: dto.vehicleCategoryCode,
      regionCode: dto.regionCode,
      durationMin: dto.durationMin,
      guardCount: dto.guardCount,
      vehicleCount: dto.vehicleCount,
      hasDropoff: dto.dropoffLat != null && dto.dropoffLng != null,
      stopsCount: dto.stops?.length ?? 0,
      isCustomRequest: dto.isCustomRequest ?? false,
      requestedCompanyId: dto.requestedCompanyId,
      requestedVehicleId: dto.requestedVehicleId,
    });
    this.logger.log(
      `Quote requested ${JSON.stringify({
        userId: actor?.id,
        role: actor?.role,
        tierCode: dto.tierCode,
        vehicleCategoryCode: dto.vehicleCategoryCode,
        regionCode: dto.regionCode,
        durationMin: dto.durationMin,
        guardCount: dto.guardCount,
        vehicleCount: dto.vehicleCount,
        hasDropoff: dto.dropoffLat != null && dto.dropoffLng != null,
        stopsCount: dto.stops?.length ?? 0,
        isCustomRequest: dto.isCustomRequest ?? false,
        requestedCompanyId: dto.requestedCompanyId,
        requestedVehicleId: dto.requestedVehicleId,
      })}`,
    );

    try {
      const quote = await this.pricingService.quote(dto);
      console.log('[BookingsService] quote resolved', {
        userId: actor?.id,
        regionCode: dto.regionCode,
        totalAmountMinor: quote.totalAmountMinor,
        currency: quote.currency,
        distanceKm: quote.distanceKm,
        perMinuteRateMinor: quote.perMinuteRateMinor,
        elapsedMs: Date.now() - startedAt,
      });
      this.logger.log(
        `Quote resolved ${JSON.stringify({
          userId: actor?.id,
          regionCode: dto.regionCode,
          totalAmountMinor: quote.totalAmountMinor,
          currency: quote.currency,
          distanceKm: quote.distanceKm,
          perMinuteRateMinor: quote.perMinuteRateMinor,
          elapsedMs: Date.now() - startedAt,
        })}`,
      );
      return quote;
    } catch (error) {
      console.log('[BookingsService] quote failed', {
        userId: actor?.id,
        regionCode: dto.regionCode,
        tierCode: dto.tierCode,
        vehicleCategoryCode: dto.vehicleCategoryCode,
        elapsedMs: Date.now() - startedAt,
        error:
          error instanceof Error
            ? { name: error.name, message: error.message, stack: error.stack }
            : error,
      });
      this.logger.error(
        `Quote failed ${JSON.stringify({
          userId: actor?.id,
          regionCode: dto.regionCode,
          tierCode: dto.tierCode,
          vehicleCategoryCode: dto.vehicleCategoryCode,
          elapsedMs: Date.now() - startedAt,
          error:
            error instanceof Error
              ? { name: error.name, message: error.message, stack: error.stack }
              : error,
        })}`,
      );
      throw error;
    }
  }

  async create(actor: { id: string }, dto: CreateBookingDto) {
    const stops = this.validateStops(dto.stops);
    const snapshot = await this.pricingService.quote(dto);
    const bookingId = randomUUID();
    const idempotencyKey = dto.idempotencyKey ?? `${bookingId}:auth`;

    const authResult = await this.payments.authorize({
      bookingId,
      userId: actor.id,
      amountMinor: snapshot.totalAmountMinor,
      currency: snapshot.currency,
      paymentMethodToken: dto.paymentMethodToken,
      idempotencyKey,
    });

    if (authResult.status === PaymentStatus.FAILED) {
      throw new HttpException(
        {
          errorCode: PAYMENT_ERROR_CODES.AUTH_FAILED,
          message: authResult.failureMessage ?? 'Payment authorization failed',
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const scheduledFor = dto.scheduledFor ?? new Date();
    const booking = await this.prisma.$transaction(async (tx) => {
      const created = await tx.booking.create({
        data: {
          id: bookingId,
          userId: actor.id,
          status: BookingStatus.DISPATCHING,
          serviceType: dto.serviceType ?? ServiceType.ESCORT,
          tierCode: dto.tierCode,
          vehicleCategoryCode: dto.vehicleCategoryCode,
          guardCount: dto.guardCount ?? 1,
          vehicleCount: dto.vehicleCount ?? 0,
          pickupLat: dto.pickupLat,
          pickupLng: dto.pickupLng,
          dropoffLat: dto.dropoffLat,
          dropoffLng: dto.dropoffLng,
          scheduledFor,
          estimatedDurationMin: dto.durationMin,
          isCustomRequest: dto.isCustomRequest ?? false,
          requestedCompanyId: dto.requestedCompanyId,
          requestedVehicleId: dto.requestedVehicleId,
        },
      });

      if (stops.length > 0) {
        await tx.bookingStop.createMany({
          data: stops.map((stop, index) => ({
            bookingId: created.id,
            sequence: index,
            lat: stop.lat,
            lng: stop.lng,
            address: stop.address,
          })),
        });
      }

      await tx.bookingPricingSnapshot.create({
        data: {
          bookingId: created.id,
          marketplaceAvgHourlyRateMinor: snapshot.marketplaceAvgHourlyRateMinor,
          surgeMultiplierBps: snapshot.surgeMultiplierBps,
          distanceKm: snapshot.distanceKm,
          baseAmountMinor: snapshot.baseAmountMinor,
          surgeAmountMinor: snapshot.surgeAmountMinor,
          platformFeeMinor: snapshot.platformFeeMinor,
          taxMinor: snapshot.taxMinor,
          totalAmountMinor: snapshot.totalAmountMinor,
          currency: snapshot.currency,
        },
      });

      const payment = await tx.payment.create({
        data: this.payments.buildAuthorizationData(
          {
            bookingId: created.id,
            amountMinor: snapshot.totalAmountMinor,
            currency: snapshot.currency,
            paymentMethodToken: dto.paymentMethodToken,
            idempotencyKey,
          },
          authResult,
        ),
      });

      return { booking: created, payment };
    });

    void this.dispatchService.dispatch(booking.booking.id).catch((error) => {
      this.logger.error(
        `Dispatch failed after booking create ${JSON.stringify({
          bookingId: booking.booking.id,
          message: error instanceof Error ? error.message : String(error),
        })}`,
        error instanceof Error ? error.stack : undefined,
      );
      // Dispatch errors are surfaced via realtime events; do not bubble to the
      // create response since the booking + payment are already persisted.
    });

    return {
      booking: booking.booking,
      payment: {
        id: booking.payment.id,
        status: booking.payment.status,
        authAmountMinor: booking.payment.authAmountMinor,
        currency: booking.payment.currency,
      },
      pricing: snapshot,
    };
  }

  async assignVehicle(
    actor: { id: string; role: UserRole },
    bookingId: string,
    dto: AssignVehicleDto,
  ) {
    const assignment = await this.prisma.bookingAssignment.findFirst({
      where: { bookingId },
      include: {
        guard: { select: { id: true, companyId: true } },
        booking: { select: { id: true, status: true, userId: true } },
      },
    });
    if (!assignment) {
      throw new NotFoundException({
        errorCode: 'BOOKING_ASSIGNMENT_NOT_FOUND',
        message: 'Booking assignment not found',
      });
    }
    if (VEHICLE_ASSIGNMENT_LOCKED_STATUSES.has(assignment.booking.status)) {
      throw new BadRequestException({
        errorCode: 'BOOKING_VEHICLE_ASSIGNMENT_LOCKED',
        message: 'Vehicle assignment cannot be changed after ON_WAY',
      });
    }

    await this.assertCanAssignForCompany(actor, assignment.guard.companyId);
    const vehicle = await this.prisma.vehicle.findFirst({
      where: {
        id: dto.vehicleId,
        companyId: assignment.guard.companyId,
        isAvailable: true,
      },
      select: { id: true },
    });
    if (!vehicle) {
      throw new BadRequestException({
        errorCode: 'BOOKING_VEHICLE_UNAVAILABLE',
        message: 'Vehicle is unavailable for this booking company',
      });
    }

    const updated = await this.prisma.bookingAssignment.update({
      where: { id: assignment.id },
      data: { vehicleId: vehicle.id },
      include: {
        booking: { select: { id: true, status: true, userId: true } },
        guard: { select: { id: true } },
        vehicle: true,
      },
    });

    if (updated.booking.status === BookingStatus.ACCEPTED) {
      await this.prisma.booking.update({
        where: { id: updated.booking.id },
        data: { status: BookingStatus.VEHICLE_ASSIGNED },
      });
      updated.booking.status = BookingStatus.VEHICLE_ASSIGNED;
    }

    const payload = {
      bookingId: updated.booking.id,
      status: updated.booking.status,
      assignmentId: updated.id,
      vehicleId: updated.vehicleId,
    };
    this.realtime.emit(
      'booking:' + updated.booking.id,
      'booking.update',
      payload,
    );
    this.realtime.emit(
      'user:' + updated.booking.userId,
      'booking.update',
      payload,
    );
    this.realtime.emit('guard:' + updated.guard.id, 'booking.update', payload);

    return updated;
  }

  async listForUser(
    actor: { id: string; role: UserRole },
    scope: 'active' | 'history' | 'all',
  ) {
    const activeStatuses = [
      BookingStatus.REQUESTED,
      BookingStatus.DISPATCHING,
      BookingStatus.ACCEPTED,
      BookingStatus.VEHICLE_ASSIGNED,
      BookingStatus.ON_WAY,
      BookingStatus.IN_PROGRESS,
    ];
    const where: Prisma.BookingWhereInput = { userId: actor.id };
    if (scope === 'active') {
      where.status = { in: activeStatuses };
    } else if (scope === 'history') {
      where.status = {
        in: [
          BookingStatus.COMPLETED,
          BookingStatus.CANCELLED,
          BookingStatus.FAILED_NO_GUARDS,
        ],
      };
    }
    const bookings = await this.prisma.booking.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        pricingSnapshot: true,
        assignments: {
          take: 1,
          include: {
            guard: {
              include: {
                user: { select: { fullName: true, photoUrl: true } },
                company: { select: { id: true, name: true } },
              },
            },
            vehicle: true,
          },
        },
      },
    });
    return bookings.map((b) => {
      const assignment = b.assignments[0] ?? null;
      return {
        id: b.id,
        status: b.status,
        serviceType: b.serviceType,
        tierCode: b.tierCode,
        vehicleCategoryCode: b.vehicleCategoryCode,
        guardCount: b.guardCount,
        vehicleCount: b.vehicleCount,
        pickup: { lat: b.pickupLat, lng: b.pickupLng },
        dropoff:
          b.dropoffLat != null && b.dropoffLng != null
            ? { lat: b.dropoffLat, lng: b.dropoffLng }
            : null,
        scheduledFor: b.scheduledFor?.toISOString() ?? null,
        startedAt: b.startedAt?.toISOString() ?? null,
        completedAt: b.completedAt?.toISOString() ?? null,
        createdAt: b.createdAt.toISOString(),
        estimatedDurationMin: b.estimatedDurationMin,
        totalAmountMinor: b.pricingSnapshot?.totalAmountMinor ?? null,
        currency: b.pricingSnapshot?.currency ?? null,
        company: assignment?.guard.company
          ? {
              id: assignment.guard.company.id,
              name: assignment.guard.company.name,
            }
          : null,
        guard: assignment
          ? {
              id: assignment.guard.id,
              fullName: assignment.guard.user.fullName,
              photoUrl: assignment.guard.user.photoUrl,
            }
          : null,
      };
    });
  }

  async activeSnapshot(
    actor: { id: string; role: UserRole },
    bookingId: string,
  ) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        pricingSnapshot: true,
        payment: true,
        stops: { orderBy: { sequence: 'asc' } },
        assignments: {
          take: 1,
          include: {
            guard: {
              include: {
                user: {
                  select: {
                    id: true,
                    fullName: true,
                    photoUrl: true,
                    avgRating: true,
                    phone: true,
                  },
                },
                company: { select: { id: true, name: true } },
              },
            },
            vehicle: true,
          },
        },
        messages: {
          take: 30,
          orderBy: { sentAt: 'desc' },
          include: { sender: { select: { id: true, role: true } } },
        },
      },
    });
    if (!booking) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Booking not found',
      });
    }
    await this.assertBookingParticipant(actor, bookingId, booking);

    const assignment = booking.assignments[0];
    return {
      booking: {
        id: booking.id,
        status: booking.status,
        serviceType: booking.serviceType,
        tierCode: booking.tierCode,
        vehicleCategoryCode: booking.vehicleCategoryCode,
        guardCount: booking.guardCount,
        vehicleCount: booking.vehicleCount,
        pickup: {
          lat: booking.pickupLat,
          lng: booking.pickupLng,
          label: 'Pickup',
        },
        dropoff:
          booking.dropoffLat != null && booking.dropoffLng != null
            ? {
                lat: booking.dropoffLat,
                lng: booking.dropoffLng,
                label: 'Dropoff',
              }
            : null,
        scheduledFor: booking.scheduledFor?.toISOString() ?? null,
        startedAt: booking.startedAt?.toISOString() ?? null,
        estimatedDurationMin: booking.estimatedDurationMin,
        stops: booking.stops.map((stop) => ({
          sequence: stop.sequence,
          lat: stop.lat,
          lng: stop.lng,
          label: stop.address ?? `Stop ${stop.sequence + 1}`,
        })),
      },
      pricing: booking.pricingSnapshot,
      assignment: assignment
        ? {
            guard: {
              id: assignment.guard.id,
              fullName: assignment.guard.user.fullName,
              photoUrl: assignment.guard.user.photoUrl,
              avgRating: assignment.guard.avgRating,
              phone: assignment.guard.user.phone,
            },
            company: assignment.guard.company
              ? {
                  id: assignment.guard.company.id,
                  name: assignment.guard.company.name,
                }
              : null,
            vehicle: assignment.vehicle
              ? {
                  id: assignment.vehicle.id,
                  plate: assignment.vehicle.plate,
                  photoUrl: assignment.vehicle.photoUrl,
                  make: assignment.vehicle.make,
                  model: assignment.vehicle.model,
                  categoryCode: assignment.vehicle.categoryCode,
                }
              : null,
          }
        : null,
      lastLocation: assignment?.guard.currentLat
        ? {
            lat: assignment.guard.currentLat,
            lng: assignment.guard.currentLng,
            heading: 0,
            at:
              assignment.guard.lastSeenAt?.toISOString() ??
              booking.updatedAt.toISOString(),
          }
        : null,
      recentMessages: booking.messages
        .slice()
        .reverse()
        .map((message) => ({
          id: message.id,
          bookingId: message.bookingId,
          senderUserId: message.senderUserId,
          senderRole: message.sender.role === UserRole.GUARD ? 'GUARD' : 'USER',
          content: message.content,
          sentAt: message.sentAt.toISOString(),
          readAt: message.readAt?.toISOString() ?? null,
        })),
      pendingExtension: this.getPendingExtension(booking.payment?.metadata),
    };
  }

  async transition(
    actor: { id: string; role: UserRole },
    bookingId: string,
    to: BookingStatus,
  ) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        pricingSnapshot: true,
        payment: true,
        assignments: {
          include: {
            guard: { select: { id: true, userId: true, companyId: true } },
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
    await this.assertCanTransition(actor, booking, to);
    if (!TRANSITIONS[booking.status].includes(to)) {
      throw new BadRequestException({
        errorCode: 'BOOKING_INVALID_TRANSITION',
        message: `Cannot transition from ${booking.status} to ${to}`,
      });
    }

    if (to === BookingStatus.CANCELLED) {
      await this.applyCancellationPolicy(booking);
    }
    if (to === BookingStatus.COMPLETED) {
      const total = booking.pricingSnapshot?.totalAmountMinor ?? 0;
      if (total > 0) {
        await this.payments.captureForBooking(
          booking.id,
          total,
          `${booking.id}:complete:capture`,
        );
      }
    }

    const now = new Date();
    const updated = await this.prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: to,
        startedAt:
          to === BookingStatus.ON_WAY && !booking.startedAt
            ? now
            : booking.startedAt,
        completedAt: to === BookingStatus.COMPLETED ? now : booking.completedAt,
      },
    });

    const payload = {
      bookingId: booking.id,
      from: booking.status,
      to,
      at: now.toISOString(),
    };
    this.realtime.emit(`booking:${booking.id}`, 'status.change', payload);
    this.realtime.emit(`user:${booking.userId}`, 'booking.update', {
      bookingId: booking.id,
      status: to,
      at: payload.at,
    });
    for (const assignment of booking.assignments) {
      this.realtime.emit(`guard:${assignment.guard.id}`, 'booking.update', {
        bookingId: booking.id,
        status: to,
        at: payload.at,
      });
    }

    return { booking: updated };
  }

  async cancelFeePreview(
    actor: { id: string; role: UserRole },
    bookingId: string,
  ) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { pricingSnapshot: true },
    });
    if (!booking) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Booking not found',
      });
    }
    await this.assertBookingParticipant(actor, bookingId, booking);
    return this.computeCancelFee(booking);
  }

  async extend(
    actor: { id: string; role: UserRole },
    bookingId: string,
    dto: ExtendBookingDto,
  ) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { payment: true, pricingSnapshot: true, assignments: true },
    });
    if (!booking) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Booking not found',
      });
    }
    if (actor.role !== UserRole.USER || booking.userId !== actor.id) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
        message: "You're not on this booking",
      });
    }
    if (booking.status !== BookingStatus.IN_PROGRESS) {
      throw new BadRequestException({
        errorCode: 'EXTEND_NOT_ALLOWED',
        message: 'Extension only allowed during the trip',
      });
    }
    if (this.getPendingExtension(booking.payment?.metadata)) {
      throw new BadRequestException({
        errorCode: 'EXTEND_PENDING_EXISTS',
        message: 'A previous extension is still pending',
      });
    }

    const deltaAmountMinor = this.extensionAmountMinor(
      booking.pricingSnapshot?.totalAmountMinor ?? 0,
      booking.estimatedDurationMin,
      dto.extraMinutes,
    );

    try {
      await this.payments.topUpForBooking(
        booking.id,
        deltaAmountMinor,
        `${booking.id}:extend:${dto.extraMinutes}`,
      );
    } catch (error) {
      throw new HttpException(
        {
          errorCode: 'PAYMENT_AUTH_FAILED',
          message: "Couldn't pre-authorize the additional charge",
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const requestedAt = new Date();
    const pendingExtension = {
      extraMinutes: dto.extraMinutes,
      requestedAt: requestedAt.toISOString(),
      expiresAt: new Date(requestedAt.getTime() + 60_000).toISOString(),
    };
    const metadata = this.withPendingExtension(
      booking.payment?.metadata,
      pendingExtension,
    );
    await this.prisma.payment.update({
      where: { bookingId: booking.id },
      data: { metadata },
    });

    this.realtime.emit(`booking:${booking.id}`, 'extend.request', {
      bookingId: booking.id,
      pendingExtension,
    });

    return { pendingExtension };
  }

  async respondToExtension(
    actor: { id: string; role: UserRole },
    bookingId: string,
    dto: RespondExtensionDto,
  ) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        payment: true,
        pricingSnapshot: true,
        assignments: {
          include: { guard: { select: { id: true, userId: true } } },
        },
      },
    });
    if (!booking) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Booking not found',
      });
    }
    const isAssignedGuard = booking.assignments.some(
      (assignment) => assignment.guard.userId === actor.id,
    );
    if (actor.role !== UserRole.GUARD || !isAssignedGuard) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
        message: "You're not on this booking",
      });
    }

    const pending = this.getPendingExtension(booking.payment?.metadata);
    if (!pending) {
      throw new BadRequestException({
        errorCode: 'EXTEND_NOT_ALLOWED',
        message: 'No pending extension exists',
      });
    }

    const expired = new Date(pending.expiresAt).getTime() <= Date.now();
    const accepted = dto.accept && !expired;
    const reason = accepted ? 'ACCEPTED' : expired ? 'EXPIRED' : 'DECLINED';
    let newPricing = booking.pricingSnapshot;

    if (accepted) {
      const deltaAmountMinor = this.extensionAmountMinor(
        booking.pricingSnapshot?.totalAmountMinor ?? 0,
        booking.estimatedDurationMin,
        pending.extraMinutes,
      );
      await this.prisma.booking.update({
        where: { id: booking.id },
        data: {
          estimatedDurationMin:
            booking.estimatedDurationMin + pending.extraMinutes,
        },
      });
      if (booking.pricingSnapshot) {
        newPricing = await this.prisma.bookingPricingSnapshot.update({
          where: { bookingId: booking.id },
          data: {
            baseAmountMinor: { increment: deltaAmountMinor },
            totalAmountMinor: { increment: deltaAmountMinor },
          },
        });
      }
    }

    await this.prisma.payment.update({
      where: { bookingId: booking.id },
      data: { metadata: this.clearPendingExtension(booking.payment?.metadata) },
    });

    this.realtime.emit(`booking:${booking.id}`, 'extend.resolved', {
      bookingId: booking.id,
      accepted,
      reason,
      newPricing: accepted ? newPricing : undefined,
    });

    return { accepted, reason, newPricing: accepted ? newPricing : undefined };
  }

  private validateStops(
    stops: CreateBookingDto['stops'],
  ): { lat: number; lng: number; address?: string }[] {
    if (!stops || stops.length === 0) return [];
    return stops.map((stop, index) => {
      if (
        typeof stop?.lat !== 'number' ||
        typeof stop?.lng !== 'number' ||
        Number.isNaN(stop.lat) ||
        Number.isNaN(stop.lng)
      ) {
        throw new BadRequestException({
          errorCode: 'BOOKING_INVALID_STOP',
          message: `Stop at index ${index} must include numeric lat and lng`,
        });
      }
      return { lat: stop.lat, lng: stop.lng, address: stop.address };
    });
  }

  private async assertCanAssignForCompany(
    actor: { id: string; role: UserRole },
    companyId: string,
  ): Promise<void> {
    if (actor.role === UserRole.PLATFORM_ADMIN) return;
    if (actor.role !== UserRole.COMPANY_ADMIN) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_ROLE',
        message: 'Only company admins may assign vehicles',
      });
    }

    const admin = await this.prisma.companyAdminUser.findUnique({
      where: { userId: actor.id },
      select: { companyId: true },
    });
    if (!admin || admin.companyId !== companyId) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_CROSS_COMPANY',
        message: 'Cannot assign vehicles for another company',
      });
    }
  }

  private async assertBookingParticipant(
    actor: { id: string; role: UserRole },
    bookingId: string,
    booking?: {
      userId: string;
      requestedCompanyId?: string | null;
      assignments?: Array<{
        guard?: { userId?: string; companyId?: string };
        guardId?: string;
      }>;
    },
  ) {
    if (actor.role === UserRole.PLATFORM_ADMIN) return;
    const record =
      booking ??
      (await this.prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
          assignments: {
            include: { guard: { select: { userId: true, companyId: true } } },
          },
        },
      }));
    if (!record) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Booking not found',
      });
    }
    if (actor.role === UserRole.USER && record.userId === actor.id) return;
    if (
      actor.role === UserRole.GUARD &&
      record.assignments?.some(
        (assignment) => assignment.guard?.userId === actor.id,
      )
    ) {
      return;
    }
    if (actor.role === UserRole.COMPANY_ADMIN) {
      const admin = await this.prisma.companyAdminUser.findUnique({
        where: { userId: actor.id },
        select: { companyId: true },
      });
      if (
        admin &&
        (record.requestedCompanyId === admin.companyId ||
          record.assignments?.some(
            (assignment) => assignment.guard?.companyId === admin.companyId,
          ))
      ) {
        return;
      }
    }
    throw new ForbiddenException({
      errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
      message: "You're not on this booking",
    });
  }

  private async assertCanTransition(
    actor: { id: string; role: UserRole },
    booking: {
      id: string;
      userId: string;
      status: BookingStatus;
      assignments: Array<{ guard: { userId: string; companyId: string } }>;
    },
    to: BookingStatus,
  ) {
    if (to === BookingStatus.CANCELLED) {
      if (actor.role !== UserRole.USER || booking.userId !== actor.id) {
        throw new ForbiddenException({
          errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
          message: "You're not on this booking",
        });
      }
      return;
    }
    const guardDrivenStatuses: BookingStatus[] = [
      BookingStatus.ON_WAY,
      BookingStatus.IN_PROGRESS,
      BookingStatus.COMPLETED,
    ];
    if (guardDrivenStatuses.includes(to)) {
      const allowed =
        actor.role === UserRole.GUARD &&
        booking.assignments.some(
          (assignment) => assignment.guard.userId === actor.id,
        );
      if (!allowed) {
        throw new ForbiddenException({
          errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
          message: "You're not on this booking",
        });
      }
      return;
    }
    if (
      to === BookingStatus.ACCEPTED ||
      to === BookingStatus.VEHICLE_ASSIGNED ||
      to === BookingStatus.FAILED_NO_GUARDS
    ) {
      if (actor.role === UserRole.PLATFORM_ADMIN) return;
    }
    throw new BadRequestException({
      errorCode: 'BOOKING_INVALID_TRANSITION',
      message: `Transition to ${to} is not available from this actor`,
    });
  }

  private computeCancelFee(booking: {
    status: BookingStatus;
    pricingSnapshot?: { totalAmountMinor: number; currency: string } | null;
  }) {
    const currency = booking.pricingSnapshot?.currency ?? 'NGN';
    if (
      booking.status === BookingStatus.REQUESTED ||
      booking.status === BookingStatus.DISPATCHING
    ) {
      return { fee: 0, currency, policyTier: 'FREE' as const };
    }
    if (
      booking.status === BookingStatus.ACCEPTED ||
      booking.status === BookingStatus.VEHICLE_ASSIGNED
    ) {
      return {
        fee: Math.min(
          5_000,
          booking.pricingSnapshot?.totalAmountMinor ?? 5_000,
        ),
        currency,
        policyTier: 'POST_ACCEPTED_FEE' as const,
      };
    }
    return {
      fee: booking.pricingSnapshot?.totalAmountMinor ?? 0,
      currency,
      policyTier: 'POST_ON_WAY_FULL' as const,
    };
  }

  private async applyCancellationPolicy(booking: {
    id: string;
    status: BookingStatus;
    pricingSnapshot?: { totalAmountMinor: number; currency: string } | null;
  }) {
    const preview = this.computeCancelFee(booking);
    if (preview.policyTier === 'FREE') {
      await this.payments.voidForBooking(
        booking.id,
        `${booking.id}:cancel:void`,
      );
      return;
    }
    if (preview.fee > 0) {
      await this.payments.captureForBooking(
        booking.id,
        preview.fee,
        `${booking.id}:cancel:capture`,
      );
    }
  }

  private extensionAmountMinor(
    currentTotalMinor: number,
    currentDurationMin: number,
    extraMinutes: number,
  ): number {
    if (currentDurationMin <= 0) return 0;
    return Math.round((currentTotalMinor / currentDurationMin) * extraMinutes);
  }

  private getPendingExtension(metadata: unknown): PendingExtension | null {
    const pending = (metadata as PaymentMetadata | null | undefined)
      ?.pendingExtension;
    if (!pending) return null;
    if (new Date(pending.expiresAt).getTime() <= Date.now()) return null;
    return pending;
  }

  private withPendingExtension(
    metadata: unknown,
    pendingExtension: PendingExtension,
  ): Prisma.InputJsonObject {
    return {
      ...((metadata as Prisma.JsonObject | null | undefined) ?? {}),
      pendingExtension,
    };
  }

  private clearPendingExtension(metadata: unknown): Prisma.InputJsonObject {
    const next = {
      ...((metadata as Prisma.JsonObject | null | undefined) ?? {}),
    } as Prisma.InputJsonObject;
    delete (next as PaymentMetadata).pendingExtension;
    return next;
  }
}
