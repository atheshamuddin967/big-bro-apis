/**
 * Bulk seed data generator. Pure functions over a seeded Faker — every run
 * with the same `SCALE` produces the same rows, so reseeding is idempotent.
 *
 * Outputs typed shapes that prisma.<model>.createMany can consume directly.
 * The seed orchestrator (prisma/seed.ts) is responsible for TRUNCATE + insert.
 */

import { faker } from '@faker-js/faker'

// ─── Scale knobs ───────────────────────────────────────────────────────────
const SCALE = {
  companies: Number(process.env['SEED_COMPANIES'] ?? 25),
  branchesPerCompanyMin: Number(process.env['SEED_BRANCHES_MIN'] ?? 2),
  branchesPerCompanyMax: Number(process.env['SEED_BRANCHES_MAX'] ?? 4),
  guardsPerBranchMin: Number(process.env['SEED_GUARDS_PER_BRANCH_MIN'] ?? 8),
  guardsPerBranchMax: Number(process.env['SEED_GUARDS_PER_BRANCH_MAX'] ?? 20),
  vehiclesPerBranchMin: Number(process.env['SEED_VEHICLES_PER_BRANCH_MIN'] ?? 3),
  vehiclesPerBranchMax: Number(process.env['SEED_VEHICLES_PER_BRANCH_MAX'] ?? 8),
  customers: Number(process.env['SEED_CUSTOMERS'] ?? 200),
  bookings: Number(process.env['SEED_BOOKINGS'] ?? 3000),
  ratingsPerCompletedRate: 0.8, // 80% of completed bookings get a rating pair
  messagesPerActive: { min: 2, max: 18 },
}

// Cities we'll drop branches into. (lat, lng) is the center.
const CITIES = [
  { city: 'LOS', region: 'NG-LA', label: 'Lagos', lat: 6.5244, lng: 3.3792 },
  { city: 'ABV', region: 'NG-FC', label: 'Abuja', lat: 9.0765, lng: 7.3986 },
  { city: 'PHC', region: 'NG-RI', label: 'Port Harcourt', lat: 4.8156, lng: 7.0498 },
  { city: 'KAN', region: 'NG-KN', label: 'Kano', lat: 12.0022, lng: 8.592 },
  { city: 'NBO', region: 'KE-30', label: 'Nairobi', lat: -1.2921, lng: 36.8219 },
  { city: 'MBA', region: 'KE-29', label: 'Mombasa', lat: -4.0435, lng: 39.6682 },
  { city: 'ACC', region: 'GH-AA', label: 'Accra', lat: 5.6037, lng: -0.187 },
  { city: 'JNB', region: 'ZA-GP', label: 'Johannesburg', lat: -26.2041, lng: 28.0473 },
  { city: 'CPT', region: 'ZA-WC', label: 'Cape Town', lat: -33.9249, lng: 18.4241 },
  { city: 'DAR', region: 'TZ-02', label: 'Dar es Salaam', lat: -6.7924, lng: 39.2083 },
] as const

const GUARD_TIERS = ['STANDARD', 'ELITE', 'ARMED', 'VIP'] as const
const VEHICLE_CATEGORIES = ['NONE', 'SEDAN', 'SUV', 'ARMORED', 'LUXURY', 'PATROL'] as const

// Distribution weights so most guards are STANDARD/ELITE and most vehicles are SEDAN/SUV.
const GUARD_TIER_WEIGHTS = { STANDARD: 50, ELITE: 30, ARMED: 15, VIP: 5 }
const VEHICLE_CATEGORY_WEIGHTS = { SEDAN: 40, SUV: 30, PATROL: 15, LUXURY: 8, ARMORED: 5, NONE: 2 }

const BOOKING_STATUS_WEIGHTS = {
  COMPLETED: 60,
  CANCELLED: 12,
  FAILED_NO_GUARDS: 5,
  IN_PROGRESS: 4,
  ON_WAY: 3,
  ACCEPTED: 3,
  VEHICLE_ASSIGNED: 2,
  DISPATCHING: 4,
  REQUESTED: 7,
}

const SERVICE_TYPES = ['ESCORT', 'STATIC', 'ARMED_PATROL', 'CONVOY'] as const

// ─── Helpers ───────────────────────────────────────────────────────────────

function id(prefix: string, n: number): string {
  // Produce stable, syntactically-valid UUIDs by overwriting the last 12 hex
  // digits of a fixed namespace prefix. Prefix MUST be 24 valid hex chars
  // followed by a dash separator placeholder we replace here.
  const tail = n.toString(16).padStart(12, '0')
  return `${prefix}${tail}`
}

function weightedPick<T extends string>(weights: Record<T, number>): T {
  const total = Object.values<number>(weights).reduce((a, b) => a + b, 0)
  let r = faker.number.float({ min: 0, max: total })
  for (const [k, w] of Object.entries(weights)) {
    r -= w as number
    if (r <= 0) return k as T
  }
  return Object.keys(weights)[0] as T
}

function clampCoord(lat: number, lng: number, jitterKm = 8): [number, number] {
  // 1 deg latitude ≈ 111km. Jitter in [-jitterKm, +jitterKm].
  const dLat = faker.number.float({ min: -jitterKm, max: jitterKm }) / 111
  const dLng = faker.number.float({ min: -jitterKm, max: jitterKm }) / (111 * Math.cos((lat * Math.PI) / 180))
  return [lat + dLat, lng + dLng]
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

// ─── Generators ────────────────────────────────────────────────────────────

export type GeneratedData = ReturnType<typeof generate>

export function generate() {
  faker.seed(42)

  const companies: {
    id: string
    name: string
    logoUrl: string
    licenseNumber: string
    commissionRateBps: number
    rating: number
  }[] = []
  const branches: {
    id: string
    companyId: string
    name: string
    cityCode: string
    regionCode: string
    dispatchBaseRadiusKm: number
    dispatchMaxRadiusKm: number
    centerLat: number
    centerLng: number
  }[] = []
  const users: {
    id: string
    phone: string
    fullName: string
    role: 'USER' | 'GUARD' | 'COMPANY_ADMIN' | 'PLATFORM_ADMIN'
    avgRating: number
  }[] = []
  const companyAdmins: {
    id: string
    userId: string
    companyId: string
    role: 'OWNER' | 'MANAGER'
  }[] = []
  const guards: {
    id: string
    userId: string
    companyId: string
    branchId: string
    tierCode: string
    isOnline: boolean
    status: 'PENDING_DOCS' | 'ACTIVE' | 'VERIFIED' | 'SUSPENDED'
    currentLat: number
    currentLng: number
    avgRating: number
    totalJobs: number
  }[] = []
  const vehicles: {
    id: string
    companyId: string
    branchId: string
    categoryCode: string
    make: string
    model: string
    plate: string
    isAvailable: boolean
  }[] = []
  const pricing: {
    id: string
    companyId: string
    tierCode: string
    vehicleCategoryCode: string
    hourlyRateMinor: number
  }[] = []
  const bookings: {
    id: string
    userId: string
    status: string
    serviceType: string
    tierCode: string
    vehicleCategoryCode: string
    guardCount: number
    vehicleCount: number
    pickupLat: number
    pickupLng: number
    dropoffLat: number | null
    dropoffLng: number | null
    scheduledFor: Date
    startedAt: Date | null
    completedAt: Date | null
    estimatedDurationMin: number
    actualDurationMin: number | null
    branchId: string // not persisted; used to colocate guard assignment
  }[] = []
  const pricingSnapshots: {
    id: string
    bookingId: string
    marketplaceAvgHourlyRateMinor: number
    surgeMultiplierBps: number
    distanceKm: number
    baseAmountMinor: number
    surgeAmountMinor: number
    platformFeeMinor: number
    taxMinor: number
    totalAmountMinor: number
    capturedAmountMinor: number
    currency: string
  }[] = []
  const payments: {
    id: string
    bookingId: string
    gateway: 'PAYSTACK' | 'STRIPE'
    authIntentId: string
    captureIntentId: string | null
    authAmountMinor: number
    capturedAmountMinor: number
    status: 'AUTHORIZED' | 'CAPTURED' | 'VOIDED' | 'FAILED'
    currency: string
  }[] = []
  const assignments: {
    id: string
    bookingId: string
    guardId: string
    vehicleId: string
    assignedAt: Date
    acceptedAt: Date
  }[] = []
  const ratings: {
    id: string
    bookingId: string
    fromUserId: string
    toType: 'GUARD' | 'USER' | 'COMPANY'
    toId: string
    stars: number
    comment: string | null
  }[] = []
  const messages: {
    id: string
    bookingId: string
    senderUserId: string
    content: string
    sentAt: Date
  }[] = []

  // Companies + branches + admins
  let userCounter = 0
  for (let ci = 0; ci < SCALE.companies; ci++) {
    const cid = id('21000000-0000-4000-8000-', ci)
    const name = faker.company.name() + ' Security'
    companies.push({
      id: cid,
      name,
      logoUrl: faker.image.urlPicsumPhotos({ width: 128, height: 128 }),
      licenseNumber: `LIC-${faker.string.alphanumeric({ length: 8, casing: 'upper' })}`,
      commissionRateBps: faker.number.int({ min: 1000, max: 2000 }),
      rating: faker.number.float({ min: 3.8, max: 4.95, fractionDigits: 2 }),
    })

    // Company owner
    const ownerUserId = id('51000000-0000-4000-8000-', userCounter++)
    users.push({
      id: ownerUserId,
      phone: `+15550${userCounter.toString().padStart(6, '0')}`,
      fullName: faker.person.fullName(),
      role: 'COMPANY_ADMIN',
      avgRating: 0,
    })
    companyAdmins.push({
      id: id('41000000-0000-4000-8000-', ci),
      userId: ownerUserId,
      companyId: cid,
      role: 'OWNER',
    })

    // Branches
    const branchCount = faker.number.int({ min: SCALE.branchesPerCompanyMin, max: SCALE.branchesPerCompanyMax })
    const branchCities = faker.helpers.arrayElements(CITIES, branchCount)
    for (let bi = 0; bi < branchCount; bi++) {
      const city = branchCities[bi]!
      const bid = id('31000000-0000-4000-8000-', ci * 100 + bi)
      branches.push({
        id: bid,
        companyId: cid,
        name: `${city.label} ${faker.helpers.arrayElement(['HQ', 'Central', 'East', 'West', 'Marina', 'Airport'])}`,
        cityCode: city.city,
        regionCode: city.region,
        dispatchBaseRadiusKm: faker.number.int({ min: 4, max: 8 }),
        dispatchMaxRadiusKm: faker.number.int({ min: 12, max: 20 }),
        centerLat: city.lat,
        centerLng: city.lng,
      })

      // Guards in this branch
      const guardCount = faker.number.int({ min: SCALE.guardsPerBranchMin, max: SCALE.guardsPerBranchMax })
      for (let gi = 0; gi < guardCount; gi++) {
        const guardUserId = id('52000000-0000-4000-8000-', userCounter++)
        users.push({
          id: guardUserId,
          phone: `+15550${userCounter.toString().padStart(6, '0')}`,
          fullName: faker.person.fullName(),
          role: 'GUARD',
          avgRating: faker.number.float({ min: 4.0, max: 5.0, fractionDigits: 2 }),
        })
        const [lat, lng] = clampCoord(city.lat, city.lng)
        const gid = id('61000000-0000-4000-8000-', ci * 10000 + bi * 100 + gi)
        guards.push({
          id: gid,
          userId: guardUserId,
          companyId: cid,
          branchId: bid,
          tierCode: weightedPick(GUARD_TIER_WEIGHTS),
          isOnline: faker.datatype.boolean({ probability: 0.6 }),
          status: faker.helpers.weightedArrayElement([
            { weight: 80, value: 'ACTIVE' },
            { weight: 10, value: 'VERIFIED' },
            { weight: 7, value: 'PENDING_DOCS' },
            { weight: 3, value: 'SUSPENDED' },
          ]),
          currentLat: lat,
          currentLng: lng,
          avgRating: faker.number.float({ min: 4.0, max: 5.0, fractionDigits: 2 }),
          totalJobs: faker.number.int({ min: 0, max: 400 }),
        })
      }

      // Vehicles in this branch
      const vehicleCount = faker.number.int({ min: SCALE.vehiclesPerBranchMin, max: SCALE.vehiclesPerBranchMax })
      for (let vi = 0; vi < vehicleCount; vi++) {
        const cat = weightedPick(VEHICLE_CATEGORY_WEIGHTS)
        const vid = id('71000000-0000-4000-8000-', ci * 10000 + bi * 100 + vi)
        vehicles.push({
          id: vid,
          companyId: cid,
          branchId: bid,
          categoryCode: cat,
          make: faker.vehicle.manufacturer(),
          model: faker.vehicle.model(),
          plate: `${city.city}-${faker.string.alphanumeric({ length: 4, casing: 'upper' })}-${faker.string.alpha({ length: 2, casing: 'upper' })}-${ci}${bi}${vi}`,
          isAvailable: faker.datatype.boolean({ probability: 0.85 }),
        })
      }
    }

    // Company pricing matrix — random subset of tier × category overrides.
    const matrixRows = faker.number.int({ min: 4, max: 10 })
    const seen = new Set<string>()
    for (let pi = 0; pi < matrixRows; pi++) {
      const t = faker.helpers.arrayElement(GUARD_TIERS)
      const v = faker.helpers.arrayElement(VEHICLE_CATEGORIES)
      const key = `${t}|${v}`
      if (seen.has(key)) continue
      seen.add(key)
      pricing.push({
        id: id('81000000-0000-4000-8000-', ci * 100 + pi),
        companyId: cid,
        tierCode: t,
        vehicleCategoryCode: v,
        hourlyRateMinor: faker.number.int({ min: 400_000, max: 4_000_000 }),
      })
    }
  }

  // Customers
  const customerIds: string[] = []
  for (let i = 0; i < SCALE.customers; i++) {
    const uid = id('80000000-0000-4000-8000-', userCounter++)
    users.push({
      id: uid,
      phone: `+15550${userCounter.toString().padStart(6, '0')}`,
      fullName: faker.person.fullName(),
      role: 'USER',
      avgRating: faker.number.float({ min: 3.5, max: 5.0, fractionDigits: 2 }),
    })
    customerIds.push(uid)
  }

  // Bookings
  for (let bi = 0; bi < SCALE.bookings; bi++) {
    const branch = faker.helpers.arrayElement(branches)
    const branchGuards = guards.filter((g) => g.branchId === branch.id && ['ACTIVE', 'VERIFIED'].includes(g.status))
    const branchVehicles = vehicles.filter((v) => v.branchId === branch.id && v.categoryCode !== 'NONE')
    if (branchGuards.length === 0) continue

    const tier = faker.helpers.arrayElement(GUARD_TIERS)
    const cat = faker.helpers.arrayElement(VEHICLE_CATEGORIES)
    const service = faker.helpers.arrayElement(SERVICE_TYPES)
    const status = weightedPick(BOOKING_STATUS_WEIGHTS)
    const customerId = faker.helpers.arrayElement(customerIds)
    const [pickupLat, pickupLng] = clampCoord(branch.centerLat, branch.centerLng, 6)
    const hasDropoff = service !== 'STATIC' && faker.datatype.boolean({ probability: 0.8 })
    const [dropoffLat, dropoffLng] = hasDropoff ? clampCoord(branch.centerLat, branch.centerLng, 12) : [null, null]
    const scheduledFor = faker.date.between({ from: '2026-03-01', to: '2026-05-12' })
    const durationMin = faker.number.int({ min: 30, max: 480 })
    const isActive = ['ON_WAY', 'IN_PROGRESS'].includes(status)
    const startedAt = isActive || status === 'COMPLETED' ? new Date(scheduledFor.getTime() + 60_000) : null
    const completedAt =
      status === 'COMPLETED' ? new Date(scheduledFor.getTime() + durationMin * 60_000) : null

    const bid = id('91000000-0000-4000-8000-', bi)
    bookings.push({
      id: bid,
      userId: customerId,
      status,
      serviceType: service,
      tierCode: tier,
      vehicleCategoryCode: cat,
      guardCount: faker.helpers.weightedArrayElement([
        { weight: 70, value: 1 },
        { weight: 20, value: 2 },
        { weight: 8, value: 3 },
        { weight: 2, value: 4 },
      ]),
      vehicleCount: cat === 'NONE' ? 0 : 1,
      pickupLat,
      pickupLng,
      dropoffLat,
      dropoffLng,
      scheduledFor,
      startedAt,
      completedAt,
      estimatedDurationMin: durationMin,
      actualDurationMin: status === 'COMPLETED' ? durationMin + faker.number.int({ min: -10, max: 30 }) : null,
      branchId: branch.id,
    })

    // Pricing snapshot
    const baseHourly = faker.number.int({ min: 500_000, max: 3_000_000 })
    const distanceKm = dropoffLat !== null ? haversineKm(pickupLat, pickupLng, dropoffLat!, dropoffLng!) : 0
    const surgeBps = faker.number.int({ min: 10_000, max: 18_000 })
    const baseAmount = Math.round((baseHourly * durationMin) / 60)
    const surgeAmount = Math.round((baseAmount * (surgeBps - 10_000)) / 10_000)
    const platformFee = Math.round((baseAmount + surgeAmount) * 0.05)
    const tax = Math.round((baseAmount + surgeAmount) * 0.075)
    const total = baseAmount + surgeAmount + platformFee + tax
    pricingSnapshots.push({
      id: id('a1000000-0000-4000-8000-', bi),
      bookingId: bid,
      marketplaceAvgHourlyRateMinor: baseHourly,
      surgeMultiplierBps: surgeBps,
      distanceKm: Math.round(distanceKm * 100) / 100,
      baseAmountMinor: baseAmount,
      surgeAmountMinor: surgeAmount,
      platformFeeMinor: platformFee,
      taxMinor: tax,
      totalAmountMinor: total,
      capturedAmountMinor: status === 'COMPLETED' ? total : 0,
      currency: 'NGN',
    })

    // Payment
    const paymentStatus =
      status === 'COMPLETED'
        ? 'CAPTURED'
        : status === 'FAILED_NO_GUARDS' || status === 'CANCELLED'
          ? 'VOIDED'
          : 'AUTHORIZED'
    payments.push({
      id: id('b1000000-0000-4000-8000-', bi),
      bookingId: bid,
      gateway: faker.helpers.weightedArrayElement([
        { weight: 80, value: 'PAYSTACK' },
        { weight: 20, value: 'STRIPE' },
      ]),
      authIntentId: `seed_auth_${bi}`,
      captureIntentId: paymentStatus === 'CAPTURED' ? `seed_cap_${bi}` : null,
      authAmountMinor: total,
      capturedAmountMinor: paymentStatus === 'CAPTURED' ? total : 0,
      status: paymentStatus,
      currency: 'NGN',
    })

    // Assignment (when a guard was matched)
    const hasAssignment = !['REQUESTED', 'DISPATCHING', 'FAILED_NO_GUARDS'].includes(status)
    if (hasAssignment && branchVehicles.length > 0) {
      const guard = faker.helpers.arrayElement(branchGuards)
      const vehicle = faker.helpers.arrayElement(branchVehicles)
      assignments.push({
        id: id('c1000000-0000-4000-8000-', bi),
        bookingId: bid,
        guardId: guard.id,
        vehicleId: vehicle.id,
        assignedAt: scheduledFor,
        acceptedAt: scheduledFor,
      })

      // Ratings on completed bookings — 80% chance of a user→guard pair
      if (status === 'COMPLETED' && faker.datatype.boolean({ probability: SCALE.ratingsPerCompletedRate })) {
        ratings.push({
          id: id('d1000000-0000-4000-8000-', bi * 3),
          bookingId: bid,
          fromUserId: customerId,
          toType: 'GUARD',
          toId: guard.id,
          stars: faker.number.int({ min: 3, max: 5 }),
          comment: faker.datatype.boolean({ probability: 0.4 }) ? faker.lorem.sentence() : null,
        })
        ratings.push({
          id: id('d1000000-0000-4000-8000-', bi * 3 + 1),
          bookingId: bid,
          fromUserId: customerId,
          toType: 'COMPANY',
          toId: guard.companyId,
          stars: faker.number.int({ min: 3, max: 5 }),
          comment: null,
        })
        ratings.push({
          id: id('d1000000-0000-4000-8000-', bi * 3 + 2),
          bookingId: bid,
          fromUserId: users.find((u) => u.id === guard.userId)!.id,
          toType: 'USER',
          toId: customerId,
          stars: faker.number.int({ min: 3, max: 5 }),
          comment: null,
        })
      }

      // Messages (a few per active/completed booking)
      if (['ACCEPTED', 'ON_WAY', 'IN_PROGRESS', 'COMPLETED'].includes(status)) {
        const msgCount = faker.number.int({
          min: SCALE.messagesPerActive.min,
          max: SCALE.messagesPerActive.max,
        })
        for (let mi = 0; mi < msgCount; mi++) {
          const senderId = mi % 2 === 0 ? customerId : guard.userId
          messages.push({
            id: id('e1000000-0000-4000-8000-', bi * 100 + mi),
            bookingId: bid,
            senderUserId: senderId,
            content: faker.lorem.sentence({ min: 3, max: 12 }),
            sentAt: new Date(scheduledFor.getTime() + mi * 60_000),
          })
        }
      }
    }
  }

  return {
    companies,
    branches,
    users,
    companyAdmins,
    guards,
    vehicles,
    pricing,
    bookings,
    pricingSnapshots,
    payments,
    assignments,
    ratings,
    messages,
    counts: {
      companies: companies.length,
      branches: branches.length,
      users: users.length,
      companyAdmins: companyAdmins.length,
      guards: guards.length,
      vehicles: vehicles.length,
      pricing: pricing.length,
      bookings: bookings.length,
      pricingSnapshots: pricingSnapshots.length,
      payments: payments.length,
      assignments: assignments.length,
      ratings: ratings.length,
      messages: messages.length,
    },
  }
}
