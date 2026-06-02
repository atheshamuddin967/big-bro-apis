import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import {
  CompanyAdminRole,
  CompanyStatus,
  GuardStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RealtimeService } from '../../common/realtime/realtime.service';
import { CompanySignupDto } from './dto/company-signup.dto';
import { UpsertPricingDto } from './dto/upsert-pricing.dto';

const DEFAULT_MIN_HOURLY_RATE_MINOR = 50_000;
const PUBLIC_COMPANY_STATUSES: CompanyStatus[] = [
  CompanyStatus.ACTIVE,
  CompanyStatus.PENDING,
];
const PUBLIC_GUARD_STATUSES: GuardStatus[] = [
  GuardStatus.ACTIVE,
  GuardStatus.VERIFIED,
];

const SECURITY_INSIGHTS = [
  {
    id: 'lagos-event-access-control',
    category: 'Event Security',
    title: 'Lagos events need layered access control',
    description:
      'For weddings, concerts, and corporate events, combine guest-list checks, perimeter guards, and traffic marshals around entry points.',
    readTime: '4 min read',
    iconName: 'Shield',
    summary:
      'Large private events in Lagos often fail at the gate before they fail inside the venue. The practical goal is to separate invitation checks, crowd direction, and vehicle movement so one pressure point does not control the entire security posture.',
    marketSignals: ['Lagos', 'Events', 'Access Control'],
    sections: [
      {
        heading: 'Separate the gate from the crowd',
        body: 'Put guest verification ahead of the main entry and keep a second team focused only on flow. This reduces arguments at the door and gives supervisors a cleaner escalation path.',
        bullets: [
          'Pre-check VIP and vendor lists',
          'Keep a separate lane for suppliers',
          'Assign one guard to refusal escalation',
        ],
      },
      {
        heading: 'Treat parking as part of the perimeter',
        body: 'For Lagos venues, traffic pressure can become a security problem quickly. Vehicle marshals should manage arrival queues, ride-hailing pickups, and emergency access before guests reach the gate.',
        bullets: [
          'Keep emergency lanes open',
          'Place marshals at choke points',
          'Agree pickup zones with venue managers',
        ],
      },
    ],
    checklist: [
      'Confirm guest-list ownership',
      'Map entry and exit lanes',
      'Brief guards on refusal scripts',
    ],
  },
  {
    id: 'abuja-executive-movement',
    category: 'Executive Protection',
    title: 'Plan Abuja movements around predictable routes',
    description:
      'Executive trips around Maitama, Wuse, and the airport corridor benefit from route checks, backup vehicles, and timed departures.',
    readTime: '3 min read',
    iconName: 'Vehicle',
    summary:
      'Executive protection in Abuja depends less on speed and more on reducing predictability. Good movement planning gives the principal options when traffic, protests, airport delays, or venue changes appear.',
    marketSignals: ['Abuja', 'Executive Movement', 'Route Planning'],
    sections: [
      {
        heading: 'Plan around repeat routes',
        body: 'Frequent movement between Maitama, Wuse, Asokoro, and the airport corridor should not become routine. Teams should rotate approved routes and record what changed after each trip.',
        bullets: [
          'Prepare two route options',
          'Check event timing before departure',
          'Log traffic and incident notes',
        ],
      },
      {
        heading: 'Use backup vehicles deliberately',
        body: 'A backup vehicle is useful when it has a defined role. It can scout arrival points, hold behind the principal vehicle, or support luggage and aides without crowding the main movement.',
        bullets: [
          'Define lead and follow roles',
          'Share parking instructions early',
          'Keep comms simple and tested',
        ],
      },
    ],
    checklist: [
      'Set primary and alternate routes',
      'Confirm vehicle roles',
      'Check airport or venue timing',
    ],
  },
  {
    id: 'lekki-estate-night-coverage',
    category: 'Residential Security',
    title: 'Night coverage is critical for gated estates',
    description:
      'Lekki, Ikoyi, and Victoria Island residences should pair access logs with roving patrols during late-night visitor and delivery windows.',
    readTime: '5 min read',
    iconName: 'Home',
    summary:
      'Residential security across Lagos island neighborhoods is strongest when static gate control is paired with visible patrol routines. Visitor logs help, but late-night movement needs active supervision.',
    marketSignals: ['Lekki', 'Residential', 'Night Patrol'],
    sections: [
      {
        heading: 'Make visitor logging operational',
        body: 'Logs are only useful when guards know what to do with unusual entries. Supervisors should review repeat visitors, late deliveries, and unresolved exit records during each shift handover.',
        bullets: [
          'Record entry and exit times',
          'Flag unresolved visits',
          'Review logs at shift change',
        ],
      },
      {
        heading: 'Keep patrols visible but varied',
        body: 'Predictable patrol loops become easy to work around. Roving guards should vary their sequence while still touching key points like gates, parking rows, service entrances, and generator areas.',
        bullets: [
          'Rotate patrol sequence',
          'Check service access points',
          'Record patrol exceptions',
        ],
      },
    ],
    checklist: [
      'Audit visitor logs weekly',
      'Publish patrol zones',
      'Escalate unresolved exits',
    ],
  },
  {
    id: 'port-harcourt-industrial-escort',
    category: 'Industrial Escort',
    title: 'Industrial escorts need branch-level readiness',
    description:
      'Oil, gas, and logistics movements around Port Harcourt require guards and vehicles close to dispatch bases, not only central offices.',
    readTime: '4 min read',
    iconName: 'Location',
    summary:
      'Industrial escort work depends on proximity. A company may look strong on paper, but the useful question is whether trained guards and suitable vehicles can reach the dispatch point quickly.',
    marketSignals: ['Port Harcourt', 'Industrial', 'Escort Readiness'],
    sections: [
      {
        heading: 'Check branch-level capacity',
        body: 'For industrial movements, branch coverage matters more than the head office address. Confirm which guards and vehicles are assigned to the operating city before booking.',
        bullets: [
          'Confirm branch city and region',
          'Check vehicle category availability',
          'Ask for guard tier coverage',
        ],
      },
      {
        heading: 'Match escort posture to cargo risk',
        body: 'A low-risk personnel movement does not need the same posture as a sensitive cargo transfer. The escort plan should match route exposure, cargo value, and receiving-site procedures.',
        bullets: [
          'Classify movement risk',
          'Confirm receiving-site contacts',
          'Align vehicle category to route conditions',
        ],
      },
    ],
    checklist: [
      'Verify branch readiness',
      'Confirm vehicle category',
      'Share receiving-site contact',
    ],
  },
  {
    id: 'retail-cash-closeout',
    category: 'Retail Safety',
    title: 'Retail closeout routines reduce cash risk',
    description:
      'Malls and high-street stores should stagger closing tasks, verify pickup identities, and keep guard coverage through final cash movement.',
    readTime: '3 min read',
    iconName: 'ShieldWithCheck',
    summary:
      'Retail risk often rises after the public-facing day appears finished. Closing routines should protect staff, cash movement, and delivery exits until the last handoff is complete.',
    marketSignals: ['Retail', 'Cash Handling', 'Closeout'],
    sections: [
      {
        heading: 'Stagger the closeout routine',
        body: 'Avoid moving cash, dismissing staff, and closing shutters at the same moment. A staggered sequence keeps guards focused and reduces confusion around the final handoff.',
        bullets: [
          'Separate cash count and staff exit',
          'Keep one guard at customer-facing access',
          'Close service access last',
        ],
      },
      {
        heading: 'Verify every pickup identity',
        body: 'Cash, inventory, and document pickups should use pre-agreed identities and callback numbers. Guards should not rely on uniforms, branded vehicles, or verbal claims alone.',
        bullets: [
          'Use callback verification',
          'Record pickup time and name',
          'Escalate unexpected substitutions',
        ],
      },
    ],
    checklist: [
      'Sequence closing tasks',
      'Verify pickups by callback',
      'Keep coverage until final handoff',
    ],
  },
];

function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly audit: AuditService,
  ) {}

  private async loadMinHourlyRateMinor(): Promise<number> {
    const row = await this.prisma.platformConfig.findUnique({
      where: { key: 'pricing.minHourlyRateMinor' },
    });
    const v = (row?.value as { value?: number } | null)?.value;
    return typeof v === 'number' && v >= 0 ? v : DEFAULT_MIN_HOURLY_RATE_MINOR;
  }

  private async assertCallerCanWriteCompany(
    actor: { id: string; role: UserRole },
    companyId: string,
  ): Promise<void> {
    if (actor.role === UserRole.PLATFORM_ADMIN) return;
    if (actor.role !== UserRole.COMPANY_ADMIN) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_ROLE',
        message: 'Only company admins may write company resources',
      });
    }
    const admin = await this.prisma.companyAdminUser.findUnique({
      where: { userId: actor.id },
      select: { companyId: true },
    });
    if (!admin || admin.companyId !== companyId) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_CROSS_COMPANY',
        message: 'Cannot operate on another company',
      });
    }
  }

  async getPublicHome() {
    const [companyCount, guardCount] = await Promise.all([
      this.prisma.company.count({
        where: { status: { in: PUBLIC_COMPANY_STATUSES } },
      }),
      this.prisma.guard.count({
        where: {
          status: { in: PUBLIC_GUARD_STATUSES },
          company: { status: { in: PUBLIC_COMPANY_STATUSES } },
        },
      }),
    ]);

    return {
      stats: [
        {
          key: 'totalCompanies',
          icon: 'Icon',
          label: 'Total Companies',
          value: formatCount(companyCount),
          growth: 'Nigerian security providers',
        },
        {
          key: 'totalGuards',
          icon: 'People',
          label: 'Total Guards',
          value: formatCount(guardCount),
          growth: 'Active security personnel',
        },
      ],
      insights: SECURITY_INSIGHTS,
    };
  }

  async listPublic(input: {
    regionCode?: string;
    featured?: boolean;
    limit?: number;
  }) {
    const where: Prisma.CompanyWhereInput = {
      status: { in: PUBLIC_COMPANY_STATUSES },
    };
    if (input.regionCode) {
      where.branches = { some: { regionCode: input.regionCode } };
    }
    const companies = await this.prisma.company.findMany({
      where,
      take: input.limit ?? 50,
      orderBy: input.featured
        ? [{ rating: 'desc' }, { createdAt: 'desc' }]
        : [{ name: 'asc' }],
      select: {
        id: true,
        name: true,
        logoUrl: true,
        rating: true,
        createdAt: true,
        _count: { select: { guards: true, vehicles: true, branches: true } },
        branches: {
          select: { regionCode: true, cityCode: true },
          take: 5,
        },
      },
    });
    return companies.map((c) => ({
      id: c.id,
      name: c.name,
      logoUrl: c.logoUrl,
      rating: c.rating,
      guardCount: c._count.guards,
      vehicleCount: c._count.vehicles,
      branchCount: c._count.branches,
      regions: Array.from(new Set(c.branches.map((b) => b.regionCode))),
      cities: Array.from(new Set(c.branches.map((b) => b.cityCode))),
    }));
  }

  async getPublicDetails(companyId: string) {
    const company = await this.prisma.company.findFirst({
      where: {
        id: companyId,
        status: { in: PUBLIC_COMPANY_STATUSES },
      },
      select: {
        id: true,
        name: true,
        logoUrl: true,
        rating: true,
        createdAt: true,
        branches: {
          select: {
            id: true,
            name: true,
            regionCode: true,
            cityCode: true,
          },
        },
        guards: {
          where: { status: { in: PUBLIC_GUARD_STATUSES } },
          orderBy: { avgRating: 'desc' },
          select: {
            id: true,
            avgRating: true,
            tierCode: true,
            user: { select: { fullName: true, photoUrl: true } },
          },
        },
        vehicles: {
          select: {
            id: true,
            plate: true,
            make: true,
            model: true,
            categoryCode: true,
            photoUrl: true,
          },
        },
        pricingRows: {
          select: {
            tierCode: true,
            vehicleCategoryCode: true,
            hourlyRateMinor: true,
          },
        },
        _count: { select: { guards: true, vehicles: true } },
      },
    });
    if (!company) return null;
    return {
      id: company.id,
      name: company.name,
      logoUrl: company.logoUrl,
      rating: company.rating,
      branches: company.branches,
      guardCount: company._count.guards,
      vehicleCount: company._count.vehicles,
      guards: company.guards.map((g) => ({
        id: g.id,
        avgRating: g.avgRating,
        tierCode: g.tierCode,
        fullName: g.user.fullName,
        photoUrl: g.user.photoUrl,
      })),
      vehicles: company.vehicles,
      pricing: company.pricingRows,
    };
  }

  async listPricing(actor: { id: string; role: UserRole }, companyId: string) {
    await this.assertCallerCanWriteCompany(actor, companyId);
    return this.prisma.companyPricing.findMany({
      where: { companyId },
      orderBy: [{ tierCode: 'asc' }, { vehicleCategoryCode: 'asc' }],
    });
  }

  async upsertPricing(
    actor: { id: string; role: UserRole },
    companyId: string,
    dto: UpsertPricingDto,
  ) {
    await this.assertCallerCanWriteCompany(actor, companyId);

    const minRate = await this.loadMinHourlyRateMinor();
    const offending = dto.rows.find(
      (r) => r.hourlyRateMinor < minRate && r.vehicleCategoryCode !== 'NONE',
    );
    if (offending) {
      throw new BadRequestException({
        errorCode: 'PRICING_BELOW_MIN',
        message: `hourlyRateMinor must be >= ${minRate}`,
        details: {
          tierCode: offending.tierCode,
          vehicleCategoryCode: offending.vehicleCategoryCode,
          minHourlyRateMinor: minRate,
        },
      });
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const writes = dto.rows.map((r) =>
        tx.companyPricing.upsert({
          where: {
            companyId_tierCode_vehicleCategoryCode: {
              companyId,
              tierCode: r.tierCode,
              vehicleCategoryCode: r.vehicleCategoryCode,
            },
          },
          create: {
            companyId,
            tierCode: r.tierCode,
            vehicleCategoryCode: r.vehicleCategoryCode,
            hourlyRateMinor: r.hourlyRateMinor,
          },
          update: { hourlyRateMinor: r.hourlyRateMinor },
        }),
      );
      const rows = await Promise.all(writes);
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'COMPANY_PRICING_UPDATED',
          targetType: 'Company',
          targetId: companyId,
          payload: { rowCount: rows.length } as Prisma.InputJsonValue,
        },
        tx,
      );
      return rows;
    });
    return { rows: result };
  }

  async signup(dto: CompanySignupDto) {
    const existingAdmin = await this.prisma.companyAdminUser.findFirst({
      where: { user: { phone: dto.owner.phone } },
      select: { id: true },
    });

    if (existingAdmin) {
      throw new ConflictException({
        errorCode: 'CONFLICT_COMPANY_EXISTS',
        message: 'A company already exists for this owner phone',
      });
    }

    const company = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { phone: dto.owner.phone },
        update: {
          fullName: dto.owner.fullName,
          role: UserRole.COMPANY_ADMIN,
        },
        create: {
          phone: dto.owner.phone,
          fullName: dto.owner.fullName,
          role: UserRole.COMPANY_ADMIN,
        },
      });

      const createdCompany = await tx.company.create({
        data: {
          name: dto.name,
          licenseNumber: dto.licenseNumber,
          payoutMethod: dto.payoutMethod,
          status: CompanyStatus.PENDING,
        },
      });

      await tx.companyAdminUser.create({
        data: {
          userId: user.id,
          companyId: createdCompany.id,
          role: CompanyAdminRole.OWNER,
        },
      });

      return createdCompany;
    });

    this.realtime.emit('platform:admin', 'company.verification-needed', {
      companyId: company.id,
      name: company.name,
    });

    return company;
  }
}
