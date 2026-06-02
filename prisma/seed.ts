/**
 * E1.3 — idempotent bulk seed.
 *
 * Strategy:
 *  1. Upsert platform catalogs (GuardTier, VehicleCategory, PlatformConfig,
 *     platform admin user) — small, stable, never wiped.
 *  2. TRUNCATE every bulk table in FK-safe order (CASCADE).
 *  3. createMany the fixed-Faker-seed bulk dataset from scripts/seed-data-generator.ts.
 *
 * Running this twice in a row produces identical row counts because:
 *  - catalogs use deterministic-keyed upserts
 *  - bulk tables are wiped before insert
 *  - the generator is seeded (`faker.seed(42)`), so every row's contents are
 *    deterministic
 *
 * Scale knobs (env vars, see scripts/seed-data-generator.ts):
 *   SEED_COMPANIES, SEED_BRANCHES_MIN/MAX, SEED_GUARDS_PER_BRANCH_MIN/MAX,
 *   SEED_VEHICLES_PER_BRANCH_MIN/MAX, SEED_CUSTOMERS, SEED_BOOKINGS.
 */

import 'dotenv/config'
import { PrismaClient, Prisma } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

import { generate } from '../scripts/seed-data-generator'

const pool = new Pool({ connectionString: process.env['DATABASE_URL'] })
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })

const PLATFORM_ADMIN_ID = '00000000-0000-0000-0000-000000000001'
const PLATFORM_ADMIN_PHONE = process.env['SEED_PLATFORM_ADMIN_PHONE'] ?? '+19999999999'

// Batch size for createMany. Supabase pooler comfortably handles ~500/row.
const BATCH = 500

function chunks<T>(arr: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
  return out
}

async function seedCatalogs() {
  const tiers = [
    { code: 'STANDARD' as const, label: 'Standard', baseHourlyRateMinor: 500_000, scarcityFactorBps: 10_000 },
    { code: 'ELITE' as const, label: 'Elite', baseHourlyRateMinor: 900_000, scarcityFactorBps: 11_000 },
    { code: 'ARMED' as const, label: 'Armed', baseHourlyRateMinor: 1_400_000, scarcityFactorBps: 12_500 },
    { code: 'VIP' as const, label: 'VIP', baseHourlyRateMinor: 2_500_000, scarcityFactorBps: 15_000 },
  ]
  for (const t of tiers) {
    await prisma.guardTier.upsert({ where: { code: t.code }, create: t, update: t })
  }

  const cats = [
    { code: 'NONE' as const, label: 'No vehicle', baseHourlyRateMinor: 0 },
    { code: 'SEDAN' as const, label: 'Sedan', baseHourlyRateMinor: 250_000 },
    { code: 'SUV' as const, label: 'SUV', baseHourlyRateMinor: 400_000 },
    { code: 'ARMORED' as const, label: 'Armored', baseHourlyRateMinor: 1_200_000 },
    { code: 'LUXURY' as const, label: 'Luxury', baseHourlyRateMinor: 800_000 },
    { code: 'PATROL' as const, label: 'Patrol', baseHourlyRateMinor: 600_000 },
  ]
  for (const c of cats) {
    await prisma.vehicleCategory.upsert({ where: { code: c.code }, create: c, update: c })
  }

  const config = [
    {
      key: 'surge.bands',
      value: {
        version: 1,
        peakBands: [
          { startHourUtc: 7, endHourUtc: 9, multiplierBps: 12_000 },
          { startHourUtc: 17, endHourUtc: 21, multiplierBps: 13_000 },
        ],
        supplyBands: [
          { maxAvailableGuards: 3, multiplierBps: 14_000 },
          { maxAvailableGuards: 10, multiplierBps: 11_000 },
        ],
      },
    },
    { key: 'pricing.perKmRateMinor', value: { value: 15_000 } },
    { key: 'pricing.commissionRateBps', value: { value: 1_500 } },
    { key: 'cancel.flatFeeMinor', value: { value: 500_000 } },
    {
      key: 'notifications.channels',
      value: {
        DISPATCH_OFFER: ['PUSH'],
        BOOKING_UPDATE: ['PUSH'],
        SOS_FIRED: ['PUSH', 'SMS'],
        PAYMENT_FAILED: ['PUSH', 'EMAIL'],
        VERIFICATION_NEEDED: ['EMAIL', 'PUSH'],
      },
    },
  ]
  for (const r of config) {
    await prisma.platformConfig.upsert({
      where: { key: r.key },
      create: { key: r.key, value: r.value },
      update: { value: r.value },
    })
  }

  await prisma.user.upsert({
    where: { id: PLATFORM_ADMIN_ID },
    create: {
      id: PLATFORM_ADMIN_ID,
      phone: PLATFORM_ADMIN_PHONE,
      fullName: 'Platform Admin',
      role: 'PLATFORM_ADMIN',
    },
    update: { fullName: 'Platform Admin', role: 'PLATFORM_ADMIN' },
  })
}

async function truncateBulkTables() {
  // Wipe in dependency-safe order using CASCADE. The catalogs (GuardTier,
  // VehicleCategory, PlatformConfig) and the platform admin row are NOT
  // truncated. The platform admin's `auditLogs` relation is a target of
  // CASCADE — that's fine, audit logs aren't seeded.
  const tables = [
    'Message',
    'Rating',
    'BookingAssignment',
    'DispatchOffer',
    'DispatchAttempt',
    'Payment',
    'BookingPricingSnapshot',
    'SosEvent',
    'Report',
    'Booking',
    'Notification',
    'AuditLog',
    'CompanyPricing',
    'GuardDocument',
    'Guard',
    'Vehicle',
    'CompanyAdminUser',
    'CompanyBranch',
    'Company',
  ]
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables.map((t) => `"${t}"`).join(', ')} CASCADE`)
  // Wipe every non-platform-admin user. (Platform admin is the only seeded
  // user that survives across reseeds.)
  await prisma.$executeRawUnsafe(`DELETE FROM "User" WHERE id <> $1`, PLATFORM_ADMIN_ID)
}

async function bulkInsert() {
  const d = generate()

  console.log('generator counts:', d.counts)

  // Insert order matches FK constraints.
  for (const batch of chunks(d.users as Prisma.UserCreateManyInput[], BATCH))
    await prisma.user.createMany({ data: batch })
  for (const batch of chunks(d.companies as Prisma.CompanyCreateManyInput[], BATCH))
    await prisma.company.createMany({ data: batch })
  const branchesForInsert = d.branches.map(({ centerLat: _lat, centerLng: _lng, ...rest }) => rest)
  for (const batch of chunks(branchesForInsert as Prisma.CompanyBranchCreateManyInput[], BATCH))
    await prisma.companyBranch.createMany({ data: batch })
  for (const batch of chunks(d.companyAdmins as Prisma.CompanyAdminUserCreateManyInput[], BATCH))
    await prisma.companyAdminUser.createMany({ data: batch })
  for (const batch of chunks(d.guards as Prisma.GuardCreateManyInput[], BATCH))
    await prisma.guard.createMany({ data: batch })
  for (const batch of chunks(d.vehicles as Prisma.VehicleCreateManyInput[], BATCH))
    await prisma.vehicle.createMany({ data: batch })
  for (const batch of chunks(d.pricing as Prisma.CompanyPricingCreateManyInput[], BATCH))
    await prisma.companyPricing.createMany({ data: batch })
  const bookingsForInsert = d.bookings.map(({ branchId: _b, ...rest }) => rest)
  for (const batch of chunks(bookingsForInsert as Prisma.BookingCreateManyInput[], BATCH))
    await prisma.booking.createMany({ data: batch })
  for (const batch of chunks(d.pricingSnapshots as Prisma.BookingPricingSnapshotCreateManyInput[], BATCH))
    await prisma.bookingPricingSnapshot.createMany({ data: batch })
  for (const batch of chunks(d.payments as Prisma.PaymentCreateManyInput[], BATCH))
    await prisma.payment.createMany({ data: batch })
  for (const batch of chunks(d.assignments as Prisma.BookingAssignmentCreateManyInput[], BATCH))
    await prisma.bookingAssignment.createMany({ data: batch })
  for (const batch of chunks(d.ratings as Prisma.RatingCreateManyInput[], BATCH))
    await prisma.rating.createMany({ data: batch })
  for (const batch of chunks(d.messages as Prisma.MessageCreateManyInput[], BATCH))
    await prisma.message.createMany({ data: batch })
}

async function main() {
  const t0 = Date.now()
  console.log('▸ seeding catalogs…')
  await seedCatalogs()

  console.log('▸ truncating bulk tables…')
  await truncateBulkTables()

  console.log('▸ inserting bulk data…')
  await bulkInsert()

  const counts = {
    tiers: await prisma.guardTier.count(),
    vehicleCategories: await prisma.vehicleCategory.count(),
    platformConfig: await prisma.platformConfig.count(),
    users: await prisma.user.count(),
    companies: await prisma.company.count(),
    branches: await prisma.companyBranch.count(),
    companyAdminUsers: await prisma.companyAdminUser.count(),
    guards: await prisma.guard.count(),
    vehicles: await prisma.vehicle.count(),
    companyPricing: await prisma.companyPricing.count(),
    bookings: await prisma.booking.count(),
    pricingSnapshots: await prisma.bookingPricingSnapshot.count(),
    payments: await prisma.payment.count(),
    assignments: await prisma.bookingAssignment.count(),
    ratings: await prisma.rating.count(),
    messages: await prisma.message.count(),
  }
  console.log('final counts:', counts)
  console.log(`✅ seeded in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
}

main()
  .catch((e) => {
    console.error('seed failed:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
