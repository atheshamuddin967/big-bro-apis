import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({ adapter });

async function main() {
  const adminEmail = 'admin@bigbros.com';
  const demoCompanyEmail = 'company@bigbros.com';
  const demoUserEmail = 'user@bigbros.com';

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      password: 'hashed_password_admin',
      fullName: 'Super Admin',
      role: 'ADMIN',
    },
  });

  console.log('Created admin user:', adminUser.email);

  const demoCompanyUser = await prisma.user.upsert({
    where: { email: demoCompanyEmail },
    update: {},
    create: {
      email: demoCompanyEmail,
      password: 'hashed_password_company',
      fullName: 'Demo Security Company',
      role: 'COMPANY_ADMIN',
    },
  });

  const demoCompany = await prisma.company.upsert({
    where: { userId: demoCompanyUser.id },
    update: {},
    create: {
      name: 'BigBros Security Services',
      registrationNumber: 'SEC-2024-001',
      address: '123 Security Street, Safety City',
      phoneNumber: '+1-555-0123',
      description: 'Professional security services for all your safety needs',
      userId: demoCompanyUser.id,
    },
  });

  console.log('Created demo company:', demoCompany.name);

  const standardTier = await prisma.guardTier.create({
    data: {
      name: 'Standard',
      hourlyRate: 25.0,
      description: 'Unarmed security guard',
      companyId: demoCompany.id,
    },
  });

  const armedTier = await prisma.guardTier.create({
    data: {
      name: 'Armed',
      hourlyRate: 45.0,
      description: 'Armed security guard',
      companyId: demoCompany.id,
    },
  });

  console.log('Created guard tiers:', standardTier.name, armedTier.name);

  const guard1 = await prisma.guard.create({
    data: {
      fullName: 'John Security',
      age: 35,
      experience: 10,
      cnic: '12345-6789012-3',
      isAvailable: true,
      companyId: demoCompany.id,
    },
  });

  const guard2 = await prisma.guard.create({
    data: {
      fullName: 'Mike Protection',
      age: 42,
      experience: 15,
      cnic: '98765-4321098-7',
      isAvailable: true,
      companyId: demoCompany.id,
    },
  });

  const guard3 = await prisma.guard.create({
    data: {
      fullName: 'Sarah Shield',
      age: 28,
      experience: 5,
      cnic: '55555-1111111-1',
      isAvailable: false,
      companyId: demoCompany.id,
    },
  });

  console.log(
    'Created guards:',
    guard1.fullName,
    guard2.fullName,
    guard3.fullName,
  );

  const vehicle = await prisma.vehicle.create({
    data: {
      model: 'Toyota Land Cruiser',
      hourlyRate: 35.0,
      description: 'Standard security vehicle',
      companyId: demoCompany.id,
    },
  });

  console.log('Created vehicle:', vehicle.model);

  const demoUser = await prisma.user.upsert({
    where: { email: demoUserEmail },
    update: {},
    create: {
      email: demoUserEmail,
      password: 'hashed_password_user',
      fullName: 'Demo User',
      role: 'USER',
      walletBalance: 500.0,
    },
  });

  console.log('Created demo user:', demoUser.email);

  const booking = await prisma.booking.create({
    data: {
      serviceCategory: 'ESCORT',
      pickupLocation: 'Airport Terminal 1',
      dropoffLocation: 'Downtown Hotel',
      pickupLat: 40.7128,
      pickupLng: -74.006,
      dropoffLat: 40.7589,
      dropoffLng: -73.9851,
      scheduledDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      scheduledTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      durationHours: 4,
      guardCount: 2,
      guardTierId: standardTier.id,
      hourlyRate: standardTier.hourlyRate,
      subtotal: 200.0,
      tax: 20.0,
      serviceFee: 10.0,
      totalAmount: 230.0,
      status: 'PENDING',
      userId: demoUser.id,
      companyId: demoCompany.id,
    },
  });

  console.log('Created sample booking:', booking.id);

  await prisma.bookingGuard.createMany({
    data: [
      { bookingId: booking.id, guardId: guard1.id },
      { bookingId: booking.id, guardId: guard2.id },
    ],
  });

  console.log('Assigned guards to booking');

  await prisma.savedAddress.create({
    data: {
      name: 'Home',
      address: '456 Home Street, Residential Area',
      label: 'HOME',
      userId: demoUser.id,
    },
  });

  console.log('Created saved address');

  console.log('\n✅ Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
