import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { GuardTierCode, VehicleCategoryCode } from '@prisma/client';
import { CANONICAL_REGIONS } from '../../common/data/regions';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { BookingPricingSnapshotDto } from './dto/booking-pricing-snapshot.dto';
import { QuoteBookingDto } from './dto/quote-booking.dto';
import { DEFAULT_SURGE_BPS, MAX_SURGE_BPS } from './surge-config';
import { SurgeConfigService } from './surge-config.service';

const DEFAULT_PLATFORM_FEE_BPS = 1500;
const DEFAULT_TAX_BPS = 750;
const DEFAULT_CURRENCY = 'NGN';
const EARTH_RADIUS_KM = 6371;

@Injectable()
export class PricingService {
  private readonly logger = new Logger(PricingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly surgeConfig: SurgeConfigService,
  ) {}

  async quote(input: QuoteBookingDto): Promise<BookingPricingSnapshotDto> {
    const startedAt = Date.now();
    const regionCode = input.regionCode.toUpperCase();
    this.assertRegion(regionCode);

    const distanceKm = this.calculateDistanceKm(input);
    console.log('[PricingService] quote inputs normalized', {
      tierCode: input.tierCode,
      vehicleCategoryCode: input.vehicleCategoryCode,
      regionCode,
      distanceKm,
      durationMin: input.durationMin,
      guardCount: input.guardCount ?? 1,
      vehicleCount: input.vehicleCount ?? 0,
      currency: input.currency,
    });
    this.logger.log(
      `Pricing quote inputs normalized ${JSON.stringify({
        tierCode: input.tierCode,
        vehicleCategoryCode: input.vehicleCategoryCode,
        regionCode,
        distanceKm,
        durationMin: input.durationMin,
        guardCount: input.guardCount ?? 1,
        vehicleCount: input.vehicleCount ?? 0,
        currency: input.currency,
      })}`,
    );

    const [
      marketplaceAvgHourlyRateMinor,
      tierScarcityFactorBps,
      platformFeeBps,
      taxBps,
      defaultCurrency,
    ] = await Promise.all([
      this.resolveMarketplaceAvgHourlyRateMinor(
        input.tierCode,
        input.vehicleCategoryCode,
        regionCode,
      ),
      this.resolveTierScarcityFactorBps(input.tierCode),
      this.loadConfigNumber('pricing.platformFeeBps', DEFAULT_PLATFORM_FEE_BPS),
      this.loadConfigNumber('pricing.taxBps', DEFAULT_TAX_BPS),
      this.loadConfigString('pricing.defaultCurrency', DEFAULT_CURRENCY),
    ]);

    const surgeMultiplierBps = this.clampSurgeBps(
      Math.round(
        (this.surgeConfig.calculateMultiplierBps({
          scheduledFor: input.scheduledFor ?? new Date(),
          regionCode,
        }) *
          tierScarcityFactorBps) /
          DEFAULT_SURGE_BPS,
      ),
    );

    const durationHours = input.durationMin / 60;
    const unitCount = Math.max(1, input.guardCount ?? 1);
    const baseAmountMinor = Math.round(
      marketplaceAvgHourlyRateMinor * durationHours * unitCount,
    );
    const surgedSubtotalMinor = Math.round(
      (baseAmountMinor * surgeMultiplierBps) / 10000,
    );
    const surgeAmountMinor = Math.max(0, surgedSubtotalMinor - baseAmountMinor);
    const platformFeeMinor = Math.round(
      (surgedSubtotalMinor * platformFeeBps) / 10000,
    );
    const taxMinor = Math.round(
      ((surgedSubtotalMinor + platformFeeMinor) * taxBps) / 10000,
    );
    const totalAmountMinor = surgedSubtotalMinor + platformFeeMinor + taxMinor;
    const currency = (input.currency ?? defaultCurrency).toUpperCase();
    console.log('[PricingService] quote calculated', {
      tierCode: input.tierCode,
      vehicleCategoryCode: input.vehicleCategoryCode,
      regionCode,
      marketplaceAvgHourlyRateMinor,
      tierScarcityFactorBps,
      surgeMultiplierBps,
      platformFeeBps,
      taxBps,
      distanceKm,
      baseAmountMinor,
      surgeAmountMinor,
      platformFeeMinor,
      taxMinor,
      totalAmountMinor,
      currency,
      elapsedMs: Date.now() - startedAt,
    });
    this.logger.log(
      `Pricing quote calculated ${JSON.stringify({
        tierCode: input.tierCode,
        vehicleCategoryCode: input.vehicleCategoryCode,
        regionCode,
        marketplaceAvgHourlyRateMinor,
        tierScarcityFactorBps,
        surgeMultiplierBps,
        platformFeeBps,
        taxBps,
        distanceKm,
        baseAmountMinor,
        surgeAmountMinor,
        platformFeeMinor,
        taxMinor,
        totalAmountMinor,
        currency,
        elapsedMs: Date.now() - startedAt,
      })}`,
    );

    return {
      marketplaceAvgHourlyRateMinor,
      perMinuteRateMinor: Math.round(marketplaceAvgHourlyRateMinor / 60),
      surgeMultiplierBps,
      distanceKm,
      baseAmountMinor,
      surgeAmountMinor,
      platformFeeMinor,
      taxMinor,
      totalAmountMinor,
      capturedAmountMinor: 0,
      currency,
      breakdown: [
        { code: 'BASE', label: 'Base', amountMinor: baseAmountMinor },
        { code: 'SURGE', label: 'Surge', amountMinor: surgeAmountMinor },
        {
          code: 'PLATFORM_FEE',
          label: 'Platform fee',
          amountMinor: platformFeeMinor,
        },
        { code: 'TAX', label: 'Tax', amountMinor: taxMinor },
        { code: 'TOTAL', label: 'Total', amountMinor: totalAmountMinor },
      ],
    };
  }

  private assertRegion(regionCode: string): void {
    if (!CANONICAL_REGIONS.some((region) => region.regionCode === regionCode)) {
      throw new BadRequestException({
        errorCode: 'REGION_NOT_CANONICAL',
        message: 'regionCode must be canonical',
      });
    }
  }

  private calculateDistanceKm(input: QuoteBookingDto): number {
    if (input.stops?.length) {
      let distance = 0;
      let cursor = { lat: input.pickupLat, lng: input.pickupLng };
      for (const stop of input.stops) {
        distance += this.calculateSegmentKm(cursor, {
          lat: stop.lat,
          lng: stop.lng,
        });
        cursor = { lat: stop.lat, lng: stop.lng };
      }
      return Math.round(distance * 100) / 100;
    }
    if (input.dropoffLat == null || input.dropoffLng == null) return 0;
    return this.calculateSegmentKm(
      { lat: input.pickupLat, lng: input.pickupLng },
      { lat: input.dropoffLat, lng: input.dropoffLng },
    );
  }

  private calculateSegmentKm(
    from: { lat: number; lng: number },
    to: { lat: number; lng: number },
  ): number {
    const toRad = (value: number) => (value * Math.PI) / 180;
    const dLat = toRad(to.lat - from.lat);
    const dLng = toRad(to.lng - from.lng);
    const lat1 = toRad(from.lat);
    const lat2 = toRad(to.lat);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
  }

  private async resolveMarketplaceAvgHourlyRateMinor(
    tierCode: GuardTierCode,
    vehicleCategoryCode: VehicleCategoryCode,
    regionCode: string,
  ): Promise<number> {
    const aggregate = await this.prisma.companyPricing.aggregate({
      where: {
        tierCode,
        vehicleCategoryCode,
        company: {
          branches: {
            some: { regionCode },
          },
        },
      },
      _avg: { hourlyRateMinor: true },
    });
    if (aggregate._avg.hourlyRateMinor != null) {
      const avg = Math.round(aggregate._avg.hourlyRateMinor);
      console.log('[PricingService] marketplace pricing average resolved', {
        tierCode,
        vehicleCategoryCode,
        regionCode,
        hourlyRateMinor: avg,
      });
      this.logger.log(
        `Marketplace pricing average resolved ${JSON.stringify({
          tierCode,
          vehicleCategoryCode,
          regionCode,
          hourlyRateMinor: avg,
        })}`,
      );
      return avg;
    }

    const [tier, category] = await Promise.all([
      this.prisma.guardTier.findUnique({ where: { code: tierCode } }),
      this.prisma.vehicleCategory.findUnique({
        where: { code: vehicleCategoryCode },
      }),
    ]);
    const fallback =
      (tier?.baseHourlyRateMinor ?? 0) + (category?.baseHourlyRateMinor ?? 0);
    console.log(
      '[PricingService] marketplace average missing; using fallback',
      {
        tierCode,
        vehicleCategoryCode,
        regionCode,
        tierFound: Boolean(tier),
        categoryFound: Boolean(category),
        hourlyRateMinor: fallback,
      },
    );
    this.logger.warn(
      `Marketplace pricing average missing; using catalog fallback ${JSON.stringify(
        {
          tierCode,
          vehicleCategoryCode,
          regionCode,
          tierFound: Boolean(tier),
          categoryFound: Boolean(category),
          hourlyRateMinor: fallback,
        },
      )}`,
    );
    return fallback;
  }

  private async resolveTierScarcityFactorBps(
    tierCode: GuardTierCode,
  ): Promise<number> {
    const tier = await this.prisma.guardTier.findUnique({
      where: { code: tierCode },
      select: { scarcityFactorBps: true },
    });
    return tier?.scarcityFactorBps ?? DEFAULT_SURGE_BPS;
  }

  private clampSurgeBps(value: number): number {
    return Math.min(MAX_SURGE_BPS, Math.max(DEFAULT_SURGE_BPS, value));
  }

  private async loadConfigNumber(
    key: string,
    fallback: number,
  ): Promise<number> {
    const row = await this.prisma.platformConfig.findUnique({ where: { key } });
    const value = (row?.value as { value?: unknown } | null)?.value;
    return typeof value === 'number' && Number.isFinite(value)
      ? value
      : fallback;
  }

  private async loadConfigString(
    key: string,
    fallback: string,
  ): Promise<string> {
    const row = await this.prisma.platformConfig.findUnique({ where: { key } });
    const value = (row?.value as { value?: unknown } | null)?.value;
    return typeof value === 'string' && value.length === 3 ? value : fallback;
  }
}
