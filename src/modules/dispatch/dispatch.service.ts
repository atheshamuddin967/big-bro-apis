import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  BookingStatus,
  DispatchOfferResponse,
  GuardTierCode,
  UserRole,
  VehicleCategoryCode,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RealtimeService } from '../../common/realtime/realtime.service';
import { PaymentsService } from '../payments/payments.service';
import { DispatchTimerRegistry } from './dispatch-timer.registry';

const STAGE_ONE_EXPANSION_STAGE = 1;
const STAGE_TWO_EXPANSION_STAGE = 2;
const STAGE_ONE_TIMEOUT_MS = 30_000;
const STAGE_TWO_TIMEOUT_MS = 30_000;
const DEFAULT_STAGE_ONE_RADIUS_KM = 5;
const DEFAULT_STAGE_TWO_RADIUS_KM = 15;
const NON_EXPANDABLE_BOOKING_STATUSES = new Set<BookingStatus>([
  BookingStatus.ACCEPTED,
  BookingStatus.VEHICLE_ASSIGNED,
  BookingStatus.ON_WAY,
  BookingStatus.IN_PROGRESS,
  BookingStatus.COMPLETED,
  BookingStatus.CANCELLED,
  BookingStatus.FAILED_NO_GUARDS,
]);

export interface DispatchResult {
  bookingId: string;
  status: 'STAGE_1_BROADCAST' | 'NO_ELIGIBLE_GUARDS';
  attemptId?: string;
  offerCount: number;
  expiresAt?: string;
}

export interface EligibleGuardsInput {
  pickupLat: number;
  pickupLng: number;
  radiusKm: number;
  tierCode: GuardTierCode;
  vehicleCategoryCode: VehicleCategoryCode;
  guardCount: number;
  requestedCompanyId?: string;
  requestedVehicleId?: string;
  excludeGuardIds?: string[];
}

export interface EligibleGuardCandidate {
  guardId: string;
  companyId: string;
  branchId: string;
  distanceKm: number;
  avgRating: number;
  availableVehicleId: string;
}

export interface AcceptOfferInput {
  actorUserId: string;
  offerId: string;
  vehicleId: string;
}

export interface DeclineOfferInput {
  actorUserId: string;
  offerId: string;
}

interface DispatchOfferPayload {
  bookingId: string;
  attemptId: string;
  offerId?: string;
  tierCode: GuardTierCode;
  vehicleCategoryCode: VehicleCategoryCode;
  pickup: {
    lat: number;
    lng: number;
  };
  distanceKm: number;
  payoutEstimateMinor: number | null;
  expiresAt: string;
}

@Injectable()
export class DispatchService {
  private readonly logger = new Logger(DispatchService.name);

  constructor(
    private readonly timers: DispatchTimerRegistry,
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly payments: PaymentsService,
  ) {}

  async widenCustomRequest(input: {
    actorUserId: string;
    bookingId: string;
  }): Promise<{ dispatchAttemptId: string }> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: input.bookingId },
      select: {
        id: true,
        userId: true,
        status: true,
        isCustomRequest: true,
        requestedCompanyId: true,
        requestedVehicleId: true,
      },
    });

    if (!booking) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Booking not found',
      });
    }

    if (booking.userId !== input.actorUserId) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
        message: 'Not a participant',
      });
    }

    const eligibleStatuses = new Set<BookingStatus>([
      BookingStatus.DISPATCHING,
      BookingStatus.FAILED_NO_GUARDS,
    ]);
    if (!booking.isCustomRequest || !eligibleStatuses.has(booking.status)) {
      throw new ConflictException({
        errorCode: 'WIDEN_NOT_ELIGIBLE',
        message: 'Widen not available for this booking',
        details: { status: booking.status },
      });
    }

    await this.prisma.booking.update({
      where: { id: booking.id },
      data: {
        isCustomRequest: false,
        requestedCompanyId: null,
        requestedVehicleId: null,
        status: BookingStatus.DISPATCHING,
      },
    });

    const result = await this.dispatch(booking.id);
    return { dispatchAttemptId: result.attemptId ?? '' };
  }

  async dispatch(bookingId: string): Promise<DispatchResult> {
    this.logger.log(`Dispatch requested ${JSON.stringify({ bookingId })}`);
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { pricingSnapshot: true },
    });

    if (!booking) {
      throw new NotFoundException(`Booking ${bookingId} was not found`);
    }

    const radiusKm = await this.resolveStageOneRadiusKm({
      requestedCompanyId: booking.requestedCompanyId,
      requestedVehicleId: booking.requestedVehicleId,
    });
    this.logger.log(
      `Dispatch booking loaded ${JSON.stringify({
        bookingId,
        status: booking.status,
        tierCode: booking.tierCode,
        vehicleCategoryCode: booking.vehicleCategoryCode,
        guardCount: booking.guardCount,
        pickupLat: booking.pickupLat,
        pickupLng: booking.pickupLng,
        requestedCompanyId: booking.requestedCompanyId,
        requestedVehicleId: booking.requestedVehicleId,
        radiusKm,
      })}`,
    );
    const candidates = await this.findEligibleGuards({
      pickupLat: booking.pickupLat,
      pickupLng: booking.pickupLng,
      radiusKm,
      tierCode: booking.tierCode,
      vehicleCategoryCode: booking.vehicleCategoryCode,
      guardCount: booking.guardCount,
      requestedCompanyId: booking.requestedCompanyId ?? undefined,
      requestedVehicleId: booking.requestedVehicleId ?? undefined,
    });

    const uniqueCandidates = this.dedupeCandidatesByGuard(candidates);
    this.logger.log(
      `Dispatch candidates ${JSON.stringify({
        bookingId,
        rawCount: candidates.length,
        uniqueCount: uniqueCandidates.length,
        candidates: uniqueCandidates.map((candidate) => ({
          guardId: candidate.guardId,
          companyId: candidate.companyId,
          branchId: candidate.branchId,
          distanceKm: candidate.distanceKm,
          availableVehicleId: candidate.availableVehicleId,
        })),
      })}`,
    );
    if (uniqueCandidates.length === 0) {
      this.logger.warn(
        `No eligible dispatch guards ${JSON.stringify({
          bookingId,
          tierCode: booking.tierCode,
          vehicleCategoryCode: booking.vehicleCategoryCode,
          guardCount: booking.guardCount,
          radiusKm,
          requestedCompanyId: booking.requestedCompanyId,
          requestedVehicleId: booking.requestedVehicleId,
        })}`,
      );
      return {
        bookingId,
        status: 'NO_ELIGIBLE_GUARDS',
        offerCount: 0,
      };
    }

    const expiresAt = new Date(Date.now() + STAGE_ONE_TIMEOUT_MS);
    const { attempt, offerIdByGuard } = await this.prisma.$transaction(
      async (tx) => {
        const createdAttempt = await tx.dispatchAttempt.create({
          data: {
            bookingId,
            radiusKm,
            expansionStage: STAGE_ONE_EXPANSION_STAGE,
          },
        });

        const created = await tx.dispatchOffer.createManyAndReturn({
          data: uniqueCandidates.map((candidate) => ({
            dispatchAttemptId: createdAttempt.id,
            guardId: candidate.guardId,
          })),
          skipDuplicates: true,
          select: { id: true, guardId: true },
        });
        const map = new Map<string, string>(
          created.map((row) => [row.guardId, row.id]),
        );

        return { attempt: createdAttempt, offerIdByGuard: map };
      },
    );

    const expiresAtIso = this.emitDispatchOffers({
      attemptId: attempt.id,
      booking,
      candidates: uniqueCandidates,
      expiresAt,
      timeoutMs: STAGE_ONE_TIMEOUT_MS,
      offerIdByGuard,
    });
    this.logger.log(
      `Dispatch broadcast complete ${JSON.stringify({
        bookingId,
        attemptId: attempt.id,
        offerCount: uniqueCandidates.length,
        expiresAt: expiresAtIso,
      })}`,
    );

    return {
      bookingId,
      status: 'STAGE_1_BROADCAST',
      attemptId: attempt.id,
      offerCount: uniqueCandidates.length,
      expiresAt: expiresAtIso,
    };
  }

  registerAttemptTimeout(
    attemptId: string,
    callback: () => void,
    delayMs: number,
  ): void {
    this.timers.register(attemptId, callback, delayMs);
  }

  clearAttemptTimeout(attemptId: string): boolean {
    return this.timers.clear(attemptId);
  }

  async acceptOffer(input: AcceptOfferInput) {
    const guard = await this.findActorGuard(input.actorUserId);
    const acceptedAt = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const offer = await tx.dispatchOffer.findUnique({
        where: { id: input.offerId },
        include: {
          attempt: {
            include: {
              booking: true,
              offers: {
                select: { id: true, guardId: true, response: true },
              },
            },
          },
        },
      });

      if (!offer) {
        throw new NotFoundException({
          errorCode: 'DISPATCH_OFFER_NOT_FOUND',
          message: 'Dispatch offer not found',
        });
      }
      if (offer.guardId !== guard.id) {
        throw new ForbiddenException({
          errorCode: 'DISPATCH_OFFER_NOT_OWNED',
          message: 'Only the offered guard may accept this offer',
        });
      }
      if (
        offer.response !== DispatchOfferResponse.PENDING ||
        offer.attempt.expiredAt ||
        offer.attempt.acceptedByGuardId ||
        offer.attempt.booking.status !== BookingStatus.DISPATCHING
      ) {
        throw new ConflictException({
          errorCode: 'DISPATCH_OFFER_NOT_ACCEPTABLE',
          message: 'Dispatch offer is no longer acceptable',
        });
      }

      const vehicle = await tx.vehicle.findFirst({
        where: {
          id: input.vehicleId,
          companyId: guard.companyId,
          isAvailable: true,
        },
        select: { id: true, companyId: true, branchId: true },
      });
      if (!vehicle) {
        throw new ConflictException({
          errorCode: 'DISPATCH_VEHICLE_UNAVAILABLE',
          message: 'Selected vehicle is unavailable for this guard company',
        });
      }

      await tx.dispatchAttempt.update({
        where: { id: offer.dispatchAttemptId },
        data: { acceptedByGuardId: guard.id },
      });
      await tx.dispatchOffer.update({
        where: { id: offer.id },
        data: {
          response: DispatchOfferResponse.ACCEPTED,
          respondedAt: acceptedAt,
        },
      });
      const revoked = offer.attempt.offers.filter(
        (candidate) =>
          candidate.id !== offer.id &&
          candidate.response === DispatchOfferResponse.PENDING,
      );
      await tx.dispatchOffer.updateMany({
        where: {
          dispatchAttemptId: offer.dispatchAttemptId,
          id: { not: offer.id },
          response: DispatchOfferResponse.PENDING,
        },
        data: {
          response: DispatchOfferResponse.REVOKED,
          respondedAt: acceptedAt,
        },
      });
      const assignment = await tx.bookingAssignment.create({
        data: {
          bookingId: offer.attempt.bookingId,
          guardId: guard.id,
          vehicleId: vehicle.id,
          acceptedAt,
        },
      });
      const booking = await tx.booking.update({
        where: { id: offer.attempt.bookingId },
        data: { status: BookingStatus.ACCEPTED },
        select: { id: true, status: true, userId: true },
      });

      return {
        attemptId: offer.dispatchAttemptId,
        companyId: guard.companyId,
        guardId: guard.id,
        vehicleId: vehicle.id,
        booking,
        assignment,
        revokedGuardIds: revoked.map((candidate) => candidate.guardId),
      };
    });

    this.clearAttemptTimeout(result.attemptId);
    for (const guardId of result.revokedGuardIds) {
      this.realtime.emit('guard:' + guardId, 'dispatch.revoked', {
        bookingId: result.booking.id,
        attemptId: result.attemptId,
      });
    }
    const bookingPayload = {
      bookingId: result.booking.id,
      status: result.booking.status,
      assignmentId: result.assignment.id,
    };
    this.realtime.emit(
      'booking:' + result.booking.id,
      'booking.update',
      bookingPayload,
    );
    this.realtime.emit(
      'user:' + result.booking.userId,
      'booking.update',
      bookingPayload,
    );
    this.realtime.emit('company:' + result.companyId, 'vehicle.assign-needed', {
      bookingId: result.booking.id,
      guardId: result.guardId,
      assignmentId: result.assignment.id,
      currentVehicleId: result.vehicleId,
    });

    return result.assignment;
  }

  async declineOffer(input: DeclineOfferInput) {
    const guard = await this.findActorGuard(input.actorUserId);
    const offer = await this.prisma.dispatchOffer.findUnique({
      where: { id: input.offerId },
      include: {
        attempt: {
          select: { bookingId: true, expiredAt: true },
        },
      },
    });

    if (!offer) {
      throw new NotFoundException({
        errorCode: 'DISPATCH_OFFER_NOT_FOUND',
        message: 'Dispatch offer not found',
      });
    }
    if (offer.guardId !== guard.id) {
      throw new ForbiddenException({
        errorCode: 'DISPATCH_OFFER_NOT_OWNED',
        message: 'Only the offered guard may decline this offer',
      });
    }
    if (
      offer.response !== DispatchOfferResponse.PENDING ||
      offer.attempt.expiredAt
    ) {
      throw new ConflictException({
        errorCode: 'DISPATCH_OFFER_NOT_DECLINABLE',
        message: 'Dispatch offer is no longer declinable',
      });
    }

    return this.prisma.dispatchOffer.update({
      where: { id: input.offerId },
      data: {
        response: DispatchOfferResponse.DECLINED,
        respondedAt: new Date(),
      },
    });
  }

  async getOfferResponseCounts(attemptId: string) {
    const rows = await this.prisma.dispatchOffer.groupBy({
      by: ['response'],
      where: { dispatchAttemptId: attemptId },
      _count: { response: true },
    });

    return {
      attemptId,
      counts: {
        [DispatchOfferResponse.PENDING]: 0,
        [DispatchOfferResponse.ACCEPTED]: 0,
        [DispatchOfferResponse.DECLINED]: 0,
        [DispatchOfferResponse.EXPIRED]: 0,
        [DispatchOfferResponse.REVOKED]: 0,
        ...Object.fromEntries(
          rows.map((row) => [row.response, row._count.response]),
        ),
      },
    };
  }

  async findEligibleGuards(
    input: EligibleGuardsInput,
  ): Promise<EligibleGuardCandidate[]> {
    const params: unknown[] = [
      input.pickupLng,
      input.pickupLat,
      input.radiusKm * 1000,
      input.tierCode,
      input.vehicleCategoryCode,
      input.guardCount,
    ];
    let requestedCompanyFilter = '';
    let requestedVehicleFilter = '';

    if (input.requestedCompanyId) {
      params.push(input.requestedCompanyId);
      requestedCompanyFilter = `AND g."companyId" = $${params.length}::uuid`;
    }
    if (input.requestedVehicleId) {
      params.push(input.requestedVehicleId);
      requestedVehicleFilter = `AND v.id = $${params.length}::uuid`;
    }
    let excludeGuardFilter = '';
    if (input.excludeGuardIds?.length) {
      params.push(input.excludeGuardIds);
      excludeGuardFilter = `AND NOT (g.id = ANY($${params.length}::uuid[]))`;
    }

    const strictMatching =
      process.env.DISPATCH_STRICT_MATCHING === 'true' ||
      process.env.NODE_ENV === 'production';

    if (!strictMatching) {
      const relaxedParams: unknown[] = [input.pickupLng, input.pickupLat];
      let relaxedRequestedCompanyFilter = '';
      let relaxedExcludeGuardFilter = '';

      if (input.requestedCompanyId) {
        relaxedParams.push(input.requestedCompanyId);
        relaxedRequestedCompanyFilter = `AND g."companyId" = $${relaxedParams.length}::uuid`;
      }
      if (input.excludeGuardIds?.length) {
        relaxedParams.push(input.excludeGuardIds);
        relaxedExcludeGuardFilter = `AND NOT (g.id = ANY($${relaxedParams.length}::uuid[]))`;
      }

      this.logger.warn(
        `Using relaxed dev dispatch matching ${JSON.stringify({
          tierCode: input.tierCode,
          vehicleCategoryCode: input.vehicleCategoryCode,
          requestedCompanyId: input.requestedCompanyId,
          requestedVehicleId: input.requestedVehicleId,
          excludedGuardCount: input.excludeGuardIds?.length ?? 0,
        })}`,
      );

      return this.prisma.$queryRawUnsafe<EligibleGuardCandidate[]>(
        `
        SELECT DISTINCT ON (g.id)
          g.id AS "guardId",
          g."companyId" AS "companyId",
          g."branchId" AS "branchId",
          ROUND(
            (ST_Distance(
              g.location,
              ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
            ) / 1000)::numeric,
            2
          )::float AS "distanceKm",
          g."avgRating" AS "avgRating",
          v.id AS "availableVehicleId"
        FROM "Guard" g
        JOIN "Vehicle" v ON v."companyId" = g."companyId"
        WHERE g."isOnline" = true
          AND g.status = 'VERIFIED'
          AND v."isAvailable" = true
          ${relaxedRequestedCompanyFilter}
          ${relaxedExcludeGuardFilter}
        ORDER BY g.id, "distanceKm" ASC, g."avgRating" DESC, v."updatedAt" DESC
        `,
        ...relaxedParams,
      );
    }

    /*
     * Strict production query:
     * - requires a company to have enough online verified guards for guardCount
     * - requires an available matching vehicle in the same company
     * - enforces pickup radius with ST_DWithin
     *
     * Local dev defaults to the relaxed query above so seeded guards can receive
     * offers without carefully matching city/radius/capacity. Set
     * DISPATCH_STRICT_MATCHING=true to exercise this strict path locally.
     */
    return this.prisma.$queryRawUnsafe<EligibleGuardCandidate[]>(
      `
      WITH eligible_companies AS (
        SELECT g."companyId"
        FROM "Guard" g
        WHERE g."isOnline" = true
          AND g.status = 'VERIFIED'
          AND g."tierCode" = $4::"GuardTierCode"
          ${requestedCompanyFilter}
          ${excludeGuardFilter}
        GROUP BY g."companyId"
        HAVING COUNT(*) >= $6
      ),
      matching_vehicles AS (
        SELECT DISTINCT ON (v."companyId")
          v.id,
          v."companyId"
        FROM "Vehicle" v
        WHERE v."isAvailable" = true
          AND v."categoryCode" = $5::"VehicleCategoryCode"
          ${requestedVehicleFilter}
        ORDER BY v."companyId", v."updatedAt" DESC
      )
      SELECT
        g.id AS "guardId",
        g."companyId" AS "companyId",
        g."branchId" AS "branchId",
        ROUND(
          (ST_Distance(
            g.location,
            ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
          ) / 1000)::numeric,
          2
        )::float AS "distanceKm",
        g."avgRating" AS "avgRating",
        mv.id AS "availableVehicleId"
      FROM "Guard" g
      JOIN eligible_companies ec ON ec."companyId" = g."companyId"
      JOIN matching_vehicles mv ON mv."companyId" = g."companyId"
      WHERE g."isOnline" = true
        AND g.status = 'VERIFIED'
        AND g."tierCode" = $4::"GuardTierCode"
        AND ST_DWithin(
          g.location,
          ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
          $3
        )
        ${requestedCompanyFilter}
        ${excludeGuardFilter}
      ORDER BY "distanceKm" ASC, g."avgRating" DESC
      `,
      ...params,
    );
  }

  private async resolveStageOneRadiusKm(input: {
    requestedCompanyId: string | null;
    requestedVehicleId: string | null;
  }): Promise<number> {
    if (input.requestedVehicleId) {
      const vehicle = await this.prisma.vehicle.findUnique({
        where: { id: input.requestedVehicleId },
        select: {
          branch: {
            select: { dispatchBaseRadiusKm: true },
          },
        },
      });

      if (vehicle?.branch.dispatchBaseRadiusKm) {
        return vehicle.branch.dispatchBaseRadiusKm;
      }
    }

    if (input.requestedCompanyId) {
      const branch = await this.prisma.companyBranch.findFirst({
        where: { companyId: input.requestedCompanyId },
        orderBy: { name: 'asc' },
        select: { dispatchBaseRadiusKm: true },
      });

      if (branch?.dispatchBaseRadiusKm) {
        return branch.dispatchBaseRadiusKm;
      }
    }

    return DEFAULT_STAGE_ONE_RADIUS_KM;
  }

  private async findActorGuard(actorUserId: string): Promise<{
    id: string;
    companyId: string;
    branchId: string;
  }> {
    const guard = await this.prisma.guard.findUnique({
      where: { userId: actorUserId },
      select: { id: true, companyId: true, branchId: true, user: true },
    });

    if (!guard || guard.user.role !== UserRole.GUARD) {
      throw new ForbiddenException({
        errorCode: 'GUARD_PROFILE_REQUIRED',
        message: 'A guard profile is required for dispatch offers',
      });
    }

    return {
      id: guard.id,
      companyId: guard.companyId,
      branchId: guard.branchId,
    };
  }

  private async resolveStageTwoRadiusKm(input: {
    requestedCompanyId: string | null;
    requestedVehicleId: string | null;
  }): Promise<number> {
    if (input.requestedVehicleId) {
      const vehicle = await this.prisma.vehicle.findUnique({
        where: { id: input.requestedVehicleId },
        select: {
          branch: {
            select: { dispatchMaxRadiusKm: true },
          },
        },
      });

      if (vehicle?.branch.dispatchMaxRadiusKm) {
        return vehicle.branch.dispatchMaxRadiusKm;
      }
    }

    if (input.requestedCompanyId) {
      const branch = await this.prisma.companyBranch.findFirst({
        where: { companyId: input.requestedCompanyId },
        orderBy: { name: 'asc' },
        select: { dispatchMaxRadiusKm: true },
      });

      if (branch?.dispatchMaxRadiusKm) {
        return branch.dispatchMaxRadiusKm;
      }
    }

    return DEFAULT_STAGE_TWO_RADIUS_KM;
  }

  private dedupeCandidatesByGuard(
    candidates: EligibleGuardCandidate[],
  ): EligibleGuardCandidate[] {
    const seen = new Set<string>();
    return candidates.filter((candidate) => {
      if (seen.has(candidate.guardId)) return false;
      seen.add(candidate.guardId);
      return true;
    });
  }

  private emitDispatchOffers(input: {
    attemptId: string;
    booking: {
      id: string;
      pickupLat: number;
      pickupLng: number;
      tierCode: GuardTierCode;
      vehicleCategoryCode: VehicleCategoryCode;
      pricingSnapshot?: { totalAmountMinor: number } | null;
    };
    candidates: EligibleGuardCandidate[];
    expiresAt: Date;
    timeoutMs: number;
    offerIdByGuard?: Map<string, string>;
  }): string {
    const expiresAtIso = input.expiresAt.toISOString();
    for (const candidate of input.candidates) {
      const room = 'guard:' + candidate.guardId;
      const payload = {
        bookingId: input.booking.id,
        attemptId: input.attemptId,
        offerId: input.offerIdByGuard?.get(candidate.guardId),
        tierCode: input.booking.tierCode,
        vehicleCategoryCode: input.booking.vehicleCategoryCode,
        pickup: {
          lat: input.booking.pickupLat,
          lng: input.booking.pickupLng,
        },
        distanceKm: candidate.distanceKm,
        payoutEstimateMinor:
          input.booking.pricingSnapshot?.totalAmountMinor ?? null,
        expiresAt: expiresAtIso,
      } satisfies DispatchOfferPayload;
      this.logger.log(
        `Emitting dispatch offer ${JSON.stringify({
          room,
          bookingId: payload.bookingId,
          attemptId: payload.attemptId,
          offerId: payload.offerId,
          guardId: candidate.guardId,
          distanceKm: payload.distanceKm,
          expiresAt: payload.expiresAt,
        })}`,
      );
      this.realtime.emit(room, 'dispatch.offer', payload);
    }

    this.registerAttemptTimeout(
      input.attemptId,
      () => {
        void this.handleAttemptTimeout(input.attemptId);
      },
      input.timeoutMs,
    );

    return expiresAtIso;
  }

  async handleAttemptTimeout(attemptId: string): Promise<void> {
    this.timers.clear(attemptId);

    const attempt = await this.prisma.dispatchAttempt.findUnique({
      where: { id: attemptId },
      include: {
        booking: {
          include: { pricingSnapshot: true },
        },
        offers: {
          select: { guardId: true },
        },
      },
    });

    if (!attempt) return;
    if (attempt.acceptedByGuardId) return;
    if (NON_EXPANDABLE_BOOKING_STATUSES.has(attempt.booking.status)) return;

    if (attempt.expansionStage === STAGE_ONE_EXPANSION_STAGE) {
      await this.expandStageOneAttempt(attempt);
      return;
    }

    if (attempt.expansionStage === STAGE_TWO_EXPANSION_STAGE) {
      await this.failStageTwoAttempt(attempt);
    }
  }

  private async expirePendingAttemptOffers(attemptId: string): Promise<Date> {
    const expiredAt = new Date();
    await this.prisma.dispatchAttempt.update({
      where: { id: attemptId },
      data: { expiredAt },
    });
    await this.prisma.dispatchOffer.updateMany({
      where: {
        dispatchAttemptId: attemptId,
        response: DispatchOfferResponse.PENDING,
      },
      data: {
        response: DispatchOfferResponse.EXPIRED,
        respondedAt: expiredAt,
      },
    });

    return expiredAt;
  }

  private async expandStageOneAttempt(attempt: {
    id: string;
    bookingId: string;
    offers: { guardId: string }[];
    booking: {
      id: string;
      status: BookingStatus;
      pickupLat: number;
      pickupLng: number;
      tierCode: GuardTierCode;
      vehicleCategoryCode: VehicleCategoryCode;
      guardCount: number;
      requestedCompanyId: string | null;
      requestedVehicleId: string | null;
      pricingSnapshot?: { totalAmountMinor: number } | null;
    };
  }): Promise<void> {
    await this.expirePendingAttemptOffers(attempt.id);

    const radiusKm = await this.resolveStageTwoRadiusKm({
      requestedCompanyId: attempt.booking.requestedCompanyId,
      requestedVehicleId: attempt.booking.requestedVehicleId,
    });
    const previouslyOfferedGuardIds = attempt.offers.map(
      (offer) => offer.guardId,
    );
    const candidates = await this.findEligibleGuards({
      pickupLat: attempt.booking.pickupLat,
      pickupLng: attempt.booking.pickupLng,
      radiusKm,
      tierCode: attempt.booking.tierCode,
      vehicleCategoryCode: attempt.booking.vehicleCategoryCode,
      guardCount: attempt.booking.guardCount,
      requestedCompanyId: attempt.booking.requestedCompanyId ?? undefined,
      requestedVehicleId: attempt.booking.requestedVehicleId ?? undefined,
      excludeGuardIds: previouslyOfferedGuardIds,
    });

    const uniqueCandidates = this.dedupeCandidatesByGuard(candidates);
    if (uniqueCandidates.length === 0) return;

    const { stageTwoAttempt, offerIdByGuard } = await this.prisma.$transaction(
      async (tx) => {
        const createdAttempt = await tx.dispatchAttempt.create({
          data: {
            bookingId: attempt.bookingId,
            radiusKm,
            expansionStage: STAGE_TWO_EXPANSION_STAGE,
          },
        });

        const created = await tx.dispatchOffer.createManyAndReturn({
          data: uniqueCandidates.map((candidate) => ({
            dispatchAttemptId: createdAttempt.id,
            guardId: candidate.guardId,
          })),
          skipDuplicates: true,
          select: { id: true, guardId: true },
        });
        const map = new Map<string, string>(
          created.map((row) => [row.guardId, row.id]),
        );

        return { stageTwoAttempt: createdAttempt, offerIdByGuard: map };
      },
    );

    this.emitDispatchOffers({
      attemptId: stageTwoAttempt.id,
      booking: attempt.booking,
      candidates: uniqueCandidates,
      expiresAt: new Date(Date.now() + STAGE_TWO_TIMEOUT_MS),
      timeoutMs: STAGE_TWO_TIMEOUT_MS,
      offerIdByGuard,
    });
  }

  private async failStageTwoAttempt(attempt: {
    id: string;
    bookingId: string;
    booking: {
      id: string;
      status: BookingStatus;
      userId: string;
    };
  }): Promise<void> {
    await this.expirePendingAttemptOffers(attempt.id);

    const booking = await this.prisma.booking.update({
      where: { id: attempt.bookingId },
      data: { status: BookingStatus.FAILED_NO_GUARDS },
      select: {
        id: true,
        status: true,
        userId: true,
      },
    });

    await this.voidPaymentAuthorizationForFailedDispatch(booking.id);

    const payload = {
      bookingId: booking.id,
      status: booking.status,
      retryEligible: true,
    };
    this.realtime.emit('booking:' + booking.id, 'booking.update', payload);
    this.realtime.emit('user:' + booking.userId, 'booking.update', payload);
  }

  async voidPaymentAuthorizationForFailedDispatch(
    bookingId: string,
  ): Promise<void> {
    try {
      await this.payments.voidForBooking(
        bookingId,
        `${bookingId}:void:dispatch`,
      );
    } catch {
      // Idempotent: missing payment (e.g., booking failed before authorize)
      // is acceptable. Reconciliation will repair any partial state.
    }
  }
}
