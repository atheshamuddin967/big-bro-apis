/**
 * E1.4 — generates a frozen TypeScript snapshot of the API's enums + DTO
 * contract shapes for each non-API surface. Surfaces import the generated
 * file rather than reaching across the monorepo, so they stay independent
 * npm projects.
 *
 * Run: `npm run gen:types`
 */

import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

// Mirror of the enums and shapes exported from src/common/types/index.ts.
// Kept inline here so this script can run without importing the API barrel
// (which would force a full tsconfig path resolution).
const ENUMS: Record<string, readonly string[]> = {
  UserRole: ['USER', 'GUARD', 'COMPANY_ADMIN', 'PLATFORM_ADMIN'],
  CompanyStatus: ['PENDING', 'ACTIVE', 'SUSPENDED'],
  CompanyAdminRole: ['OWNER', 'MANAGER'],
  GuardTierCode: ['STANDARD', 'ELITE', 'ARMED', 'VIP'],
  VehicleCategoryCode: ['NONE', 'SEDAN', 'SUV', 'ARMORED', 'LUXURY', 'PATROL'],
  GuardStatus: ['PENDING_DOCS', 'ACTIVE', 'VERIFIED', 'SUSPENDED'],
  GuardDocumentType: ['LICENSE', 'WEAPONS_PERMIT', 'TRAINING_CERT', 'ID'],
  ServiceType: ['ESCORT', 'STATIC', 'ARMED_PATROL', 'CONVOY'],
  BookingStatus: [
    'REQUESTED',
    'DISPATCHING',
    'ACCEPTED',
    'VEHICLE_ASSIGNED',
    'ON_WAY',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED',
    'FAILED_NO_GUARDS',
  ],
  DispatchOfferResponse: ['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'REVOKED'],
  PaymentGateway: ['PAYSTACK', 'STRIPE'],
  PaymentStatus: ['PENDING', 'AUTHORIZED', 'CAPTURED', 'VOIDED', 'FAILED'],
  RatingToType: ['GUARD', 'USER', 'COMPANY'],
  ReportAgainstType: ['USER', 'GUARD', 'COMPANY'],
  ReportSeverity: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
  ReportStatus: ['PENDING', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'],
}

const DTO_BLOCK = `
export interface BookingQuoteRequest {
  tierCode: string
  vehicleCategoryCode: string
  guardCount: number
  vehicleCount: number
  pickupLat: number
  pickupLng: number
  dropoffLat?: number
  dropoffLng?: number
  scheduledFor: string
  durationMin: number
  regionCode: string
}

export interface BookingPricingBreakdown {
  marketplaceAvgHourlyRateMinor: number
  surgeMultiplierBps: number
  distanceKm: number
  baseAmountMinor: number
  surgeAmountMinor: number
  platformFeeMinor: number
  taxMinor: number
  totalAmountMinor: number
  currency: string
}
`

function renderEnum(name: string, values: readonly string[]): string {
  const valuesBlock = values.map((v) => `  ${v}: '${v}',`).join('\n')
  const typeBlock = values.map((v) => `'${v}'`).join(' | ')
  return [
    `export const ${name} = {`,
    valuesBlock,
    `} as const`,
    `export type ${name} = ${typeBlock}`,
  ].join('\n')
}

function render(): string {
  const header = [
    '// AUTO-GENERATED — do not edit by hand. Run `npm run gen:types` in api/.',
    `// Generated at ${new Date().toISOString()}`,
    '',
  ].join('\n')

  const enumsBlock = Object.entries(ENUMS)
    .map(([name, values]) => renderEnum(name, values))
    .join('\n\n')

  return [header, enumsBlock, DTO_BLOCK].join('\n')
}

function writeTarget(rootRelative: string): void {
  const target = join(__dirname, '..', '..', rootRelative)
  const dir = dirname(target)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(target, render(), 'utf-8')
  // eslint-disable-next-line no-console
  console.log(`wrote ${rootRelative}`)
}

if (require.main === module) {
  writeTarget('mobile/src/types/api.gen.ts')
  writeTarget('guard-mobile/src/types/api.gen.ts')
  writeTarget('admin-web/lib/api.gen.ts')
}

export { render, ENUMS }
