import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🚀 Starting Database Seeding...');

  // 1. CLEAR PREVIOUS DATA (Optional but recommended for a clean start in dev)
  // await prisma.bookingGuard.deleteMany();
  // ... other deletions if needed

  // 2. CREATE ADMIN
  const adminEmail = 'admin@bigbros.com';
  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      password: 'hashed_password_admin', // For Supabase flow, this might not be used
      fullName: 'Super Admin - BigBros',
      role: 'ADMIN',
    },
  });
  console.log('✅ Admin user created');

  // 3. CREATE COMPANIES
  const companiesData = [
    {
      email: 'contact@eko-shields.com.ng',
      name: 'Eko Shields Security Ltd',
      address: 'Plot 15, Adetokunbo Ademola Street, Victoria Island, Lagos',
      phone: '+234 801 234 5678',
      regNum: 'RC-1234567',
      description:
        'Lagos premier security firm specializing in VIP protection and home security across the Island and Lekki axis.',
    },
    {
      email: 'ops@abuja-elite.com.ng',
      name: 'Abuja Elite Guards & Patrol',
      address: 'Suite 202, Maitama Plaza, Maitama, Abuja FCT',
      phone: '+234 703 456 7890',
      regNum: 'RC-7654321',
      description:
        'State-of-the-art security services in the capital. Trusted by executives and diplomats.',
    },
    {
      email: 'service@ph-defense.com.ng',
      name: 'Niger Delta Defense Systems',
      address: '10 Trans-Amadi Layout, Port Harcourt, Rivers State',
      phone: '+234 902 987 6543',
      regNum: 'RC-9988776',
      description:
        'Specialized escort services for high-risk zones and industrial security in the south-south region.',
    },
  ];

  const companies = [];
  for (const data of companiesData) {
    const user = await prisma.user.upsert({
      where: { email: data.email },
      update: {},
      create: {
        email: data.email,
        password: 'company_secure_pass',
        fullName: `${data.name} Admin`,
        role: 'COMPANY_ADMIN',
      },
    });

    const company = await prisma.company.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        name: data.name,
        registrationNumber: data.regNum,
        address: data.address,
        phoneNumber: data.phone,
        description: data.description,
        userId: user.id,
      },
    });
    companies.push(company);
    console.log(`✅ Company created: ${company.name}`);
  }

  // 4. CREATE GUARD TIERS FOR EACH COMPANY
  for (const company of companies) {
    const tiers = [
      {
        name: 'Standard',
        rate: 1500,
        desc: 'Unarmed, basic patrol and monitoring.',
      },
      {
        name: 'Armed Response',
        rate: 3500,
        desc: 'Trained armed personnel for high-security needs.',
      },
      {
        name: 'VIP Close Protection',
        rate: 7500,
        desc: 'Elite bodyguards with advanced tactical training.',
      },
    ];

    for (const tier of tiers) {
      await prisma.guardTier.create({
        data: {
          name: tier.name,
          hourlyRate: tier.rate,
          description: tier.desc,
          companyId: company.id,
        },
      });
    }
  }
  console.log('✅ Guard tiers created for all companies');

  // 5. CREATE GUARDS
  const guardNames = [
    'Chukwudi Okafor',
    'Obinna Nwosu',
    'Emeka Anyaoku',
    'Uche Nwachukwu',
    'Ibrahim Musa',
    'Ahmed Bello',
    'Mustapha Gwadabe',
    'Sani Abacha (Demo)',
    'Olumide Adekunle',
    'Babatunde Fashola (Demo)',
    'Adebayo Shittu',
    'Kayode Fayemi',
    'Precious Peters',
    'Gift Onyeka',
    'Blessing Udoh',
    'Mary James',
  ];

  for (let i = 0; i < guardNames.length; i++) {
    const company = companies[i % companies.length];
    await prisma.guard.create({
      data: {
        fullName: guardNames[i],
        age: 25 + Math.floor(Math.random() * 20),
        experience: 2 + Math.floor(Math.random() * 15),
        cnic: `NIN-${Math.floor(Math.random() * 900000000 + 1000000)}`,
        isAvailable: true,
        companyId: company.id,
      },
    });
  }
  console.log('✅ Nigerian guards created');

  // 6. CREATE VEHICLES
  const vehicles = [
    {
      model: 'Toyota Hilux 2022 (Tactical)',
      rate: 5000,
      desc: 'Standard security response vehicle.',
    },
    {
      model: 'Toyota Land Cruiser (Armored)',
      rate: 15000,
      desc: 'B6 armored protection for VIPs.',
    },
    {
      model: 'Mercedes Benz G-Wagon',
      rate: 25000,
      desc: 'High-profile escort vehicle.',
    },
    { model: 'Lexus LX570', rate: 20000, desc: 'Luxury security escort.' },
  ];

  for (const company of companies) {
    for (const v of vehicles) {
      await prisma.vehicle.create({
        data: {
          model: v.model,
          hourlyRate: v.rate,
          description: v.desc,
          companyId: company.id,
        },
      });
    }
  }
  console.log('✅ Luxury & Tactical vehicles created');

  // 7. CREATE DEMO USERS (CUSTOMERS)
  const customers = [
    { email: 'femi@example.com', name: 'Femi Adebayo', balance: 50000 },
    { email: 'chioma@example.com', name: 'Chioma Okereke', balance: 120000 },
    { email: 'abubakar@example.com', name: 'Alhaji Abubakar', balance: 250000 },
  ];

  const createdCustomers = [];
  let customerIndex = 0;
  for (const c of customers) {
    const user = await prisma.user.upsert({
      where: { email: c.email },
      update: { walletBalance: c.balance },
      create: {
        email: c.email,
        password: 'customer_pass',
        fullName: c.name,
        role: 'USER',
        walletBalance: c.balance,
      },
    });
    createdCustomers.push(user);

    // Add saved address for each customer
    const addresses = [
      'Banana Island, Lagos',
      'Maitama, Abuja',
      'GRA, Port Harcourt',
    ];
    await prisma.savedAddress.create({
      data: {
        name: 'Home',
        address: addresses[customerIndex % addresses.length],
        label: 'HOME',
        userId: user.id,
      },
    });
    customerIndex++;
  }
  console.log('✅ Demo customers created');

  // 8. CREATE SAMPLE BOOKINGS & REVIEWS
  for (let i = 0; i < 3; i++) {
    const customer = createdCustomers[i % createdCustomers.length];
    const company = companies[i % companies.length];

    // Get a tier for this company
    const tiers = await prisma.guardTier.findMany({
      where: { companyId: company.id },
    });
    const tier = tiers[0];

    const booking = await prisma.booking.create({
      data: {
        serviceCategory: i % 2 === 0 ? 'ESCORT' : 'HOME_SECURITY',
        pickupLocation:
          customer.email === 'femi@example.com'
            ? 'Murtala Muhammed International Airport'
            : 'Transcorp Hilton Abuja',
        scheduledDate: new Date(),
        scheduledTime: new Date(),
        durationHours: 5,
        guardCount: 2,
        guardTierId: tier.id,
        hourlyRate: tier.hourlyRate,
        subtotal: tier.hourlyRate * 5 * 2,
        tax: 500,
        serviceFee: 200,
        totalAmount: tier.hourlyRate * 5 * 2 + 700,
        status: i === 0 ? 'COMPLETED' : 'PENDING',
        userId: customer.id,
        companyId: company.id,
      },
    });

    if (booking.status === 'COMPLETED') {
      await prisma.review.create({
        data: {
          rating: 5,
          comment: 'Outstanding professionalism by the guards. Very satisfied!',
          userId: customer.id,
          companyId: company.id,
          bookingId: booking.id,
        },
      });
      console.log(
        `✅ Completed booking & review created for ${customer.fullName}`,
      );
    } else {
      console.log(`✅ Pending booking created for ${customer.fullName}`);
    }
  }

  console.log(
    '\n✨ Database seeding completed successfully with Nigerian data! ✨',
  );
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
