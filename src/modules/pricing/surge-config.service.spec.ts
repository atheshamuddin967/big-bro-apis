import { BadRequestException } from '@nestjs/common';
import { SurgeConfigService } from './surge-config.service';
import { DEFAULT_SURGE_CONFIG, SURGE_CONFIG_KEY } from './surge-config';

describe('SurgeConfigService', () => {
  const buildPrisma = (value: unknown = null) => ({
    platformConfig: {
      findUnique: jest.fn().mockResolvedValue(
        value == null
          ? null
          : {
              key: SURGE_CONFIG_KEY,
              value,
            },
      ),
    },
  });

  it('loads default surge config when PlatformConfig row is missing', async () => {
    const service = new SurgeConfigService(buildPrisma() as any);

    await expect(service.load()).resolves.toEqual(DEFAULT_SURGE_CONFIG);
    expect(service.getConfig()).toEqual(DEFAULT_SURGE_CONFIG);
  });

  it('loads and caches surge config from PlatformConfig', async () => {
    const config = {
      version: 1,
      peakBands: [{ startHourUtc: 8, endHourUtc: 10, multiplierBps: 14000 }],
      supplyBands: [
        { regionCode: 'ng-fc', maxAvailableGuards: 3, multiplierBps: 15000 },
      ],
    };
    const service = new SurgeConfigService(buildPrisma(config) as any);

    await service.load();

    expect(service.getConfig()).toEqual({
      version: 1,
      peakBands: [{ startHourUtc: 8, endHourUtc: 10, multiplierBps: 14000 }],
      supplyBands: [
        { regionCode: 'NG-FC', maxAvailableGuards: 3, multiplierBps: 15000 },
      ],
    });
  });

  it('hot reload updates cache after platform-admin PATCH', () => {
    const service = new SurgeConfigService(buildPrisma() as any);
    const next = service.replaceCache({
      version: 1,
      peakBands: [{ startHourUtc: 12, endHourUtc: 12, multiplierBps: 18000 }],
      supplyBands: [],
    });

    expect(next.peakBands[0].multiplierBps).toBe(18000);
    expect(
      service.calculateMultiplierBps({
        scheduledFor: new Date('2026-05-13T12:00:00.000Z'),
        regionCode: 'NG-FC',
      }),
    ).toBe(18000);
  });

  it('invalid surge config is rejected and old cache remains active', () => {
    const service = new SurgeConfigService(buildPrisma() as any);
    service.replaceCache(DEFAULT_SURGE_CONFIG);

    expect(() =>
      service.replaceCache({
        version: 1,
        peakBands: [{ startHourUtc: 20, endHourUtc: 10, multiplierBps: 12000 }],
        supplyBands: [],
      }),
    ).toThrow(BadRequestException);
    expect(service.getConfig()).toEqual(DEFAULT_SURGE_CONFIG);
  });

  it('clamps combined peak and supply multipliers at 25000', () => {
    const service = new SurgeConfigService(buildPrisma() as any);
    service.replaceCache({
      version: 1,
      peakBands: [{ startHourUtc: 18, endHourUtc: 18, multiplierBps: 20000 }],
      supplyBands: [
        { regionCode: 'NG-FC', maxAvailableGuards: 2, multiplierBps: 20000 },
      ],
    });

    expect(
      service.calculateMultiplierBps({
        scheduledFor: new Date('2026-05-13T18:00:00.000Z'),
        regionCode: 'NG-FC',
        availableGuards: 1,
      }),
    ).toBe(25000);
  });
});
