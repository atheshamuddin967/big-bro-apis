export interface BookingPricingBreakdownLineDto {
  code: 'BASE' | 'SURGE' | 'PLATFORM_FEE' | 'TAX' | 'TOTAL';
  label: string;
  amountMinor: number;
}

export interface BookingPricingSnapshotDto {
  marketplaceAvgHourlyRateMinor: number;
  perMinuteRateMinor: number;
  surgeMultiplierBps: number;
  distanceKm: number;
  baseAmountMinor: number;
  surgeAmountMinor: number;
  platformFeeMinor: number;
  taxMinor: number;
  totalAmountMinor: number;
  capturedAmountMinor: number;
  currency: string;
  breakdown: BookingPricingBreakdownLineDto[];
}
