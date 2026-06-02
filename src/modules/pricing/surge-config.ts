export interface SurgePeakBand {
  startHourUtc: number;
  endHourUtc: number;
  multiplierBps: number;
}

export interface SurgeSupplyBand {
  regionCode?: string;
  maxAvailableGuards: number;
  multiplierBps: number;
}

export interface SurgeConfig {
  version: 1;
  peakBands: SurgePeakBand[];
  supplyBands: SurgeSupplyBand[];
}

export const DEFAULT_SURGE_CONFIG: SurgeConfig = {
  version: 1,
  peakBands: [
    {
      startHourUtc: 17,
      endHourUtc: 21,
      multiplierBps: 12000,
    },
  ],
  supplyBands: [
    {
      regionCode: 'NG-LA',
      maxAvailableGuards: 5,
      multiplierBps: 13000,
    },
  ],
};

export const SURGE_CONFIG_KEY = 'surge.bands';
export const DEFAULT_SURGE_BPS = 10000;
export const MAX_SURGE_BPS = 25000;
