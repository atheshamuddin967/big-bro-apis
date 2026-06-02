import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

const pool = new Pool({ connectionString: process.env['DATABASE_URL'] })
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })

async function check<T>(label: string, q: string): Promise<T[]> {
  const rows = await prisma.$queryRawUnsafe<T[]>(q)
  console.log(`▸ ${label}: ${JSON.stringify(rows)}`)
  return rows
}

async function main() {
  // 1) extension installed
  await check('postgis extension', `SELECT extname FROM pg_extension WHERE extname='postgis'`)

  // 2) location column types
  await check(
    'Guard.location type',
    `SELECT udt_name FROM information_schema.columns WHERE table_name='Guard' AND column_name='location'`
  )
  await check(
    'Vehicle.location type',
    `SELECT udt_name FROM information_schema.columns WHERE table_name='Vehicle' AND column_name='location'`
  )

  // 3) GiST indexes
  await check(
    'GiST indexes',
    `SELECT indexname FROM pg_indexes WHERE indexname IN ('idx_guard_location','idx_vehicle_location') ORDER BY indexname`
  )

  // 4) triggers
  await check(
    'sync_geo triggers',
    `SELECT tgname FROM pg_trigger WHERE tgname IN ('guard_sync_geo','vehicle_sync_geo') ORDER BY tgname`
  )

  // 5) end-to-end: insert a User+Company+Branch+GuardTier+Guard with lat/lng,
  //    confirm the trigger populated location, then ST_AsText returns the
  //    expected POINT, then delete it all.
  const userId = '11111111-1111-1111-1111-111111111111'
  const companyId = '22222222-2222-2222-2222-222222222222'
  const branchId = '33333333-3333-3333-3333-333333333333'
  const guardId = '44444444-4444-4444-4444-444444444444'

  try {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "User" (id, phone, "fullName", role, "updatedAt") VALUES ($1,$2,$3,'GUARD', now())`,
      userId, `+19000000001`, 'PostGIS Test Guard'
    )
    await prisma.$executeRawUnsafe(
      `INSERT INTO "Company" (id, name, status, "licenseNumber", "updatedAt") VALUES ($1,$2,'ACTIVE','TEST', now())`,
      companyId, 'PostGIS Test Co'
    )
    await prisma.$executeRawUnsafe(
      `INSERT INTO "CompanyBranch" (id, "companyId", name, "cityCode", "regionCode") VALUES ($1,$2,'Lagos HQ','LOS','NG-LA')`,
      branchId, companyId
    )
    // GuardTier rows are seeded later (E1.3); make sure STANDARD exists.
    await prisma.$executeRawUnsafe(
      `INSERT INTO "GuardTier" (code, label, "baseHourlyRateMinor") VALUES ('STANDARD','Standard',500000) ON CONFLICT (code) DO NOTHING`
    )
    await prisma.$executeRawUnsafe(
      `INSERT INTO "Guard" (id, "userId", "companyId", "branchId", "tierCode", "currentLat", "currentLng", "updatedAt")
       VALUES ($1,$2,$3,$4,'STANDARD',6.5244,3.3792, now())`,
      guardId, userId, companyId, branchId
    )

    const trip = await check<{ wkt: string }>(
      'Guard.location ST_AsText (expect POINT(3.3792 6.5244))',
      `SELECT ST_AsText(location) AS wkt FROM "Guard" WHERE id='${guardId}'`
    )
    if (trip[0]?.wkt !== 'POINT(3.3792 6.5244)') {
      throw new Error(`unexpected WKT: ${trip[0]?.wkt}`)
    }

    // ST_DWithin smoke — search within 1km of (6.5244, 3.3792) should find it.
    const near = await check<{ id: string }>(
      'ST_DWithin (1km radius)',
      `SELECT id FROM "Guard" WHERE ST_DWithin(location, ST_SetSRID(ST_MakePoint(3.3792, 6.5244), 4326)::geography, 1000)`
    )
    if (!near.find((r) => r.id === guardId)) throw new Error('guard not found within 1km')

    console.log('\n✅ PostGIS verification passed.')
  } finally {
    await prisma.$executeRawUnsafe(`DELETE FROM "Guard" WHERE id='${guardId}'`)
    await prisma.$executeRawUnsafe(`DELETE FROM "CompanyBranch" WHERE id='${branchId}'`)
    await prisma.$executeRawUnsafe(`DELETE FROM "Company" WHERE id='${companyId}'`)
    await prisma.$executeRawUnsafe(`DELETE FROM "User" WHERE id='${userId}'`)
  }
}

main()
  .catch((e) => {
    console.error('❌ verification failed:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
