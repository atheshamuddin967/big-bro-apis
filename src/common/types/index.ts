/**
 * Shared types — single source of truth for enums and DTO contract shapes
 * consumed across the API plus the mobile, guard-mobile, and admin-web
 * surfaces. The API imports these directly; the other surfaces consume the
 * generated `api.gen.ts` produced by `scripts/gen-types.ts`.
 */

export {
  UserRole,
  CompanyStatus,
  CompanyAdminRole,
  GuardTierCode,
  VehicleCategoryCode,
  GuardStatus,
  GuardDocumentType,
  ServiceType,
  BookingStatus,
  DispatchOfferResponse,
  PaymentGateway,
  PaymentStatus,
  RatingToType,
  ReportAgainstType,
  ReportSeverity,
  ReportStatus,
} from '@prisma/client';

// Cross-surface DTO contract shapes. These are intentionally framework-
// agnostic (no class-validator decorators) so they can be shipped to mobile/
// web surfaces via `gen-types.ts`. Server-side DTOs in each module add
// validation decorators on top of these shapes.

export interface BookingQuoteRequest {
  tierCode: string;
  vehicleCategoryCode: string;
  guardCount: number;
  vehicleCount: number;
  pickupLat: number;
  pickupLng: number;
  dropoffLat?: number;
  dropoffLng?: number;
  scheduledFor: string; // ISO
  durationMin: number;
  regionCode: string;
}

export interface BookingPricingBreakdown {
  marketplaceAvgHourlyRateMinor: number;
  surgeMultiplierBps: number;
  distanceKm: number;
  baseAmountMinor: number;
  surgeAmountMinor: number;
  platformFeeMinor: number;
  taxMinor: number;
  totalAmountMinor: number;
  currency: string;
}
