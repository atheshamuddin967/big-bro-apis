import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  DEFAULT_SURGE_BPS,
  DEFAULT_SURGE_CONFIG,
  MAX_SURGE_BPS,
  SURGE_CONFIG_KEY,
  SurgeConfig,
} from './surge-config';

@Injectable()
export class SurgeConfigService implements OnModuleInit {
  private config: SurgeConfig = DEFAULT_SURGE_CONFIG;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.load();
  }

  async load(): Promise<SurgeConfig> {
    const row = await this.prisma.platformConfig.findUnique({
      where: { key: SURGE_CONFIG_KEY },
    });
    if (!row) {
      this.config = DEFAULT_SURGE_CONFIG;
      return this.config;
    }
    this.config = this.parse(row.value);
    return this.config;
  }

  getConfig(): SurgeConfig {
    return this.config;
  }

  replaceCache(value: unknown): SurgeConfig {
    this.config = this.parseConfig(value);
    return this.config;
  }

  parseConfig(value: unknown): SurgeConfig {
    return this.parse(value);
  }

  toJson(value: SurgeConfig): Prisma.InputJsonValue {
    return JSON.parse(
      JSON.stringify({
        version: value.version,
        peakBands: value.peakBands,
        supplyBands: value.supplyBands,
      }),
    ) as Prisma.InputJsonValue;
  }

  calculateMultiplierBps(input: {
    scheduledFor: Date;
    regionCode: string;
    availableGuards?: number;
  }): number {
    const peak = this.resolvePeakBps(input.scheduledFor);
    const supply = this.resolveSupplyBps(
      input.regionCode,
      input.availableGuards ?? 0,
    );
    return this.clamp(Math.round((peak * supply) / DEFAULT_SURGE_BPS));
  }

  private resolvePeakBps(scheduledFor: Date): number {
    const hour = scheduledFor.getUTCHours();
    const band = this.config.peakBands.find(
      (item) => hour >= item.startHourUtc && hour <= item.endHourUtc,
    );
    return band?.multiplierBps ?? DEFAULT_SURGE_BPS;
  }

  private resolveSupplyBps(
    regionCode: string,
    availableGuards: number,
  ): number {
    const band = this.config.supplyBands.find((item) => {
      const regionMatches =
        !item.regionCode || item.regionCode.toUpperCase() === regionCode;
      return regionMatches && availableGuards <= item.maxAvailableGuards;
    });
    return band?.multiplierBps ?? DEFAULT_SURGE_BPS;
  }

  private parse(value: unknown): SurgeConfig {
    const candidate = value as Partial<SurgeConfig> | null;
    if (!candidate || candidate.version !== 1) {
      throw this.invalid('surge config version must be 1');
    }
    if (!Array.isArray(candidate.peakBands)) {
      throw this.invalid('peakBands must be an array');
    }
    if (!Array.isArray(candidate.supplyBands)) {
      throw this.invalid('supplyBands must be an array');
    }

    const peakBands = candidate.peakBands.map((band) => {
      if (
        !Number.isInteger(band.startHourUtc) ||
        !Number.isInteger(band.endHourUtc) ||
        band.startHourUtc < 0 ||
        band.startHourUtc > 23 ||
        band.endHourUtc < 0 ||
        band.endHourUtc > 23 ||
        band.endHourUtc < band.startHourUtc
      ) {
        throw this.invalid('peak band hours must be ordered UTC hours');
      }
      if (!this.validMultiplier(band.multiplierBps)) {
        throw this.invalid('peak band multiplier is out of range');
      }
      return {
        startHourUtc: band.startHourUtc,
        endHourUtc: band.endHourUtc,
        multiplierBps: band.multiplierBps,
      };
    });

    const supplyBands = candidate.supplyBands.map((band) => {
      if (
        !Number.isInteger(band.maxAvailableGuards) ||
        band.maxAvailableGuards < 0
      ) {
        throw this.invalid('supply band maxAvailableGuards is invalid');
      }
      if (!this.validMultiplier(band.multiplierBps)) {
        throw this.invalid('supply band multiplier is out of range');
      }
      return {
        regionCode: band.regionCode?.toUpperCase(),
        maxAvailableGuards: band.maxAvailableGuards,
        multiplierBps: band.multiplierBps,
      };
    });

    return { version: 1, peakBands, supplyBands };
  }

  private validMultiplier(value: number): boolean {
    return (
      Number.isInteger(value) &&
      value >= DEFAULT_SURGE_BPS &&
      value <= MAX_SURGE_BPS
    );
  }

  private clamp(value: number): number {
    return Math.min(MAX_SURGE_BPS, Math.max(DEFAULT_SURGE_BPS, value));
  }

  private invalid(message: string): BadRequestException {
    return new BadRequestException({
      errorCode: 'SURGE_CONFIG_INVALID',
      message,
    });
  }
}
