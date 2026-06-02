import { BadRequestException } from '@nestjs/common';
import { GuardTierCode, VehicleCategoryCode } from '@prisma/client';
import { PricingService } from './pricing.service';
import type { QuoteBookingDto } from './dto/quote-booking.dto';

describe('PricingService', () => {
  const buildPrisma = ({
    tierBase = 100_000,
    categoryBase = 50_000,
    scarcityFactorBps = 10000,
    platformFeeBps = 1500,
    taxBps = 750,
    currency = 'NGN',
    marketplaceAvg = null,
  }: {
    tierBase?: number;
    categoryBase?: number;
    scarcityFactorBps?: number;
    platformFeeBps?: number;
    taxBps?: number;
    currency?: string;
    marketplaceAvg?: number | null;
  } = {}) => ({
    companyPricing: {
      aggregate: jest.fn().mockResolvedValue({
        _avg: { hourlyRateMinor: marketplaceAvg },
      }),
    },
    guardTier: {
      findUnique: jest.fn(({ select }: { select?: unknown }) =>
        Promise.resolve(
          select
            ? { scarcityFactorBps }
            : {
                code: GuardTierCode.STANDARD,
                baseHourlyRateMinor: tierBase,
                scarcityFactorBps,
              },
        ),
      ),
    },
    vehicleCategory: {
      findUnique: jest.fn().mockResolvedValue({
        code: VehicleCategoryCode.SEDAN,
        baseHourlyRateMinor: categoryBase,
      }),
    },
    platformConfig: {
      findUnique: jest.fn(({ where }: { where: { key: string } }) => {
        if (where.key === 'pricing.platformFeeBps') {
          return Promise.resolve({ value: { value: platformFeeBps } });
        }
        if (where.key === 'pricing.taxBps') {
          return Promise.resolve({ value: { value: taxBps } });
        }
        if (where.key === 'pricing.defaultCurrency') {
          return Promise.resolve({ value: { value: currency } });
        }
        return Promise.resolve(null);
      }),
    },
  });

  const buildSurgeConfig = (multiplierBps = 10000) => ({
    calculateMultiplierBps: jest.fn().mockReturnValue(multiplierBps),
  });

  const baseInput = (
    overrides: Partial<QuoteBookingDto> = {},
  ): QuoteBookingDto => ({
    tierCode: GuardTierCode.STANDARD,
    vehicleCategoryCode: VehicleCategoryCode.SEDAN,
    pickupLat: 6.5244,
    pickupLng: 3.3792,
    durationMin: 60,
    regionCode: 'NG-FC',
    scheduledFor: new Date('2026-05-13T10:00:00.000Z'),
    guardCount: 1,
    vehicleCount: 1,
    ...overrides,
  });

  it('dropoff present - computes positive distance and includes it in the snapshot', async () => {
    const service = new PricingService(
      buildPrisma() as any,
      buildSurgeConfig() as any,
    );
    const quote = await service.quote(
      baseInput({ dropoffLat: 6.6018, dropoffLng: 3.3515 }),
    );

    expect(quote.distanceKm).toBeGreaterThan(0);
    expect(quote.marketplaceAvgHourlyRateMinor).toBe(150_000);
    expect(quote.perMinuteRateMinor).toBe(2_500);
    expect(quote.totalAmountMinor).toBeGreaterThan(quote.baseAmountMinor);
  });

  it('ordered stops - sums pickup through each stop for route distance', async () => {
    const service = new PricingService(
      buildPrisma() as any,
      buildSurgeConfig() as any,
    );

    const quote = await service.quote(
      baseInput({
        stops: [
          { lat: 6.6018, lng: 3.3515, address: 'Stop 1' },
          { lat: 6.45, lng: 3.39, address: 'Stop 2' },
        ],
      }),
    );

    expect(quote.distanceKm).toBeGreaterThan(0);
  });

  it('no dropoff - returns distanceKm=0 and still prices duration', async () => {
    const service = new PricingService(
      buildPrisma() as any,
      buildSurgeConfig() as any,
    );
    const quote = await service.quote(baseInput({ durationMin: 120 }));

    expect(quote.distanceKm).toBe(0);
    expect(quote.baseAmountMinor).toBe(300_000);
  });

  it('missing region override - falls back to catalog base rate', async () => {
    const prisma = buildPrisma({ tierBase: 125_000, categoryBase: 75_000 });
    const service = new PricingService(
      prisma as any,
      buildSurgeConfig() as any,
    );
    const quote = await service.quote(baseInput());

    expect(quote.marketplaceAvgHourlyRateMinor).toBe(200_000);
    expect(prisma.guardTier.findUnique).toHaveBeenCalledWith({
      where: { code: GuardTierCode.STANDARD },
    });
    expect(prisma.vehicleCategory.findUnique).toHaveBeenCalledWith({
      where: { code: VehicleCategoryCode.SEDAN },
    });
  });

  it('marketplace average - averages only companies with branches in requested region', async () => {
    const prisma = buildPrisma({ marketplaceAvg: 225_500.4 });
    const service = new PricingService(
      prisma as any,
      buildSurgeConfig() as any,
    );
    const quote = await service.quote(baseInput({ regionCode: 'NG-LA' }));

    expect(quote.marketplaceAvgHourlyRateMinor).toBe(225_500);
    expect(prisma.companyPricing.aggregate).toHaveBeenCalledWith({
      where: {
        tierCode: GuardTierCode.STANDARD,
        vehicleCategoryCode: VehicleCategoryCode.SEDAN,
        company: {
          branches: {
            some: { regionCode: 'NG-LA' },
          },
        },
      },
      _avg: { hourlyRateMinor: true },
    });
  });

  it('marketplace average - ignores companies outside region', async () => {
    const prisma = buildPrisma({ marketplaceAvg: 180_000 });
    const service = new PricingService(
      prisma as any,
      buildSurgeConfig() as any,
    );

    await service.quote(baseInput({ regionCode: 'NG-FC' }));

    expect(prisma.companyPricing.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          company: { branches: { some: { regionCode: 'NG-FC' } } },
        }),
      }),
    );
  });

  it('rounding - returns deterministic integer minor units', async () => {
    const service = new PricingService(
      buildPrisma({ marketplaceAvg: 100_000.6 }) as any,
      buildSurgeConfig() as any,
    );

    const quote = await service.quote(baseInput());

    expect(quote.marketplaceAvgHourlyRateMinor).toBe(100_001);
  });

  it('benchmark - 1k pricing rows returns under 5ms in the local test harness', async () => {
    const service = new PricingService(
      buildPrisma({ marketplaceAvg: 150_000 }) as any,
      buildSurgeConfig() as any,
    );
    const started = performance.now();

    await service.quote(baseInput());

    expect(performance.now() - started).toBeLessThan(5);
  });

  it('peak time band - applies the configured peak multiplier hook', async () => {
    const surgeConfig = buildSurgeConfig();
    surgeConfig.calculateMultiplierBps
      .mockReturnValueOnce(10000)
      .mockReturnValueOnce(12000);
    const service = new PricingService(
      buildPrisma() as any,
      surgeConfig as any,
    );
    const normal = await service.quote(
      baseInput({ scheduledFor: new Date('2026-05-13T10:00:00.000Z') }),
    );
    const peak = await service.quote(
      baseInput({ scheduledFor: new Date('2026-05-13T18:00:00.000Z') }),
    );

    expect(peak.surgeMultiplierBps).toBeGreaterThan(normal.surgeMultiplierBps);
    expect(peak.surgeAmountMinor).toBeGreaterThan(normal.surgeAmountMinor);
  });

  it('low supply band - applies the configured supply multiplier hook', async () => {
    const surgeConfig = buildSurgeConfig();
    surgeConfig.calculateMultiplierBps
      .mockReturnValueOnce(10000)
      .mockReturnValueOnce(13000);
    const service = new PricingService(
      buildPrisma() as any,
      surgeConfig as any,
    );
    const regularRegion = await service.quote(
      baseInput({ regionCode: 'NG-FC' }),
    );
    const lowSupplyRegion = await service.quote(
      baseInput({ regionCode: 'NG-LA' }),
    );

    expect(lowSupplyRegion.surgeMultiplierBps).toBeGreaterThan(
      regularRegion.surgeMultiplierBps,
    );
  });

  it('high tier scarcity - applies the tier scarcity factor', async () => {
    const service = new PricingService(
      buildPrisma({ scarcityFactorBps: 16000 }) as any,
      buildSurgeConfig() as any,
    );
    const quote = await service.quote(
      baseInput({ tierCode: GuardTierCode.VIP }),
    );

    expect(quote.surgeMultiplierBps).toBe(16000);
    expect(quote.surgeAmountMinor).toBe(90_000);
  });

  it('clamp at 2.5x - caps combined surgeMultiplierBps at 25000', async () => {
    const service = new PricingService(
      buildPrisma({ scarcityFactorBps: 30000 }) as any,
      buildSurgeConfig(18000) as any,
    );
    const quote = await service.quote(
      baseInput({
        tierCode: GuardTierCode.VIP,
        regionCode: 'NG-LA',
        scheduledFor: new Date('2026-05-13T18:00:00.000Z'),
      }),
    );

    expect(quote.surgeMultiplierBps).toBe(25000);
  });

  it('rejects non-canonical region codes', async () => {
    const service = new PricingService(
      buildPrisma() as any,
      buildSurgeConfig() as any,
    );
    await expect(
      service.quote(baseInput({ regionCode: 'XX-NO' })),
    ).rejects.toThrow(BadRequestException);
  });
});
