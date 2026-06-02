import { Injectable } from '@nestjs/common';
import {
  CompanyStatus,
  GuardTierCode,
  Prisma,
  VehicleCategoryCode,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ListCatalogVehiclesQueryDto } from './dto/list-catalog-vehicles-query.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async listSecurityMethods() {
    const [tiers, categories] = await Promise.all([
      this.prisma.guardTier.findMany(),
      this.prisma.vehicleCategory.findMany(),
    ]);

    const tiersByCode = new Map(tiers.map((tier) => [tier.code, tier]));
    const categoriesByCode = new Map(
      categories.map((category) => [category.code, category]),
    );

    const methods: Array<{
      id: string;
      title: string;
      description: string;
      imageKey: string;
      tierCode: GuardTierCode | null;
      vehicleCategoryCode: VehicleCategoryCode | null;
      badge?: string;
      premium?: boolean;
    }> = [
      {
        id: 'standard',
        title: 'Standard',
        description: 'Discreet city travel',
        imageKey: 'method_standard',
        tierCode: GuardTierCode.STANDARD,
        vehicleCategoryCode: VehicleCategoryCode.SEDAN,
      },
      {
        id: 'patrol_suv',
        title: 'Patrol SUV',
        description: 'Rugged and commanding',
        imageKey: 'method_suv',
        tierCode: GuardTierCode.ELITE,
        vehicleCategoryCode: VehicleCategoryCode.SUV,
      },
      {
        id: 'luxury_vip',
        title: 'Luxury VIP',
        description: 'First-class executive protection',
        imageKey: 'method_luxury_vip',
        tierCode: GuardTierCode.VIP,
        vehicleCategoryCode: VehicleCategoryCode.LUXURY,
        badge: 'Premium',
        premium: true,
      },
      {
        id: 'armored',
        title: 'Armored',
        description: 'Bulletproof protection',
        imageKey: 'method_armored',
        tierCode: GuardTierCode.ARMED,
        vehicleCategoryCode: VehicleCategoryCode.ARMORED,
      },
      {
        id: 'escort_bike',
        title: 'Escort Bike',
        description: 'Rapid route clearing',
        imageKey: 'method_bike',
        tierCode: GuardTierCode.ELITE,
        vehicleCategoryCode: VehicleCategoryCode.PATROL,
      },
      {
        id: 'custom_request',
        title: 'Custom Request',
        description: 'Choose a listed vehicle',
        imageKey: 'method_suv',
        tierCode: null,
        vehicleCategoryCode: null,
      },
    ];

    return methods.map((method) => {
      const tierRate = method.tierCode
        ? (tiersByCode.get(method.tierCode)?.baseHourlyRateMinor ?? 0)
        : 0;
      const vehicleRate = method.vehicleCategoryCode
        ? (categoriesByCode.get(method.vehicleCategoryCode)
            ?.baseHourlyRateMinor ?? 0)
        : 0;
      const hourlyRateMinor = tierRate + vehicleRate;

      return {
        ...method,
        hourlyRateMinor,
        perMinuteRateMinor:
          hourlyRateMinor > 0 ? Math.round(hourlyRateMinor / 60) : null,
      };
    });
  }

  listEscortPersonnel() {
    return [
      {
        id: 'guards_only',
        title: 'Guards Only',
        description: 'Unarmed professional escort',
        iconName: 'shield-account-outline',
        guardCount: 1,
        vehicleCount: 1,
      },
      {
        id: 'armed_guards',
        title: 'Armed Guards',
        description: 'Licensed armed protection detail',
        iconName: 'shield-check-outline',
        guardCount: 1,
        vehicleCount: 1,
      },
      {
        id: 'convoy',
        title: 'Convoy',
        description: 'Armed vehicle and team',
        iconName: 'car-multiple',
        guardCount: 2,
        vehicleCount: 1,
        adjustable: true,
      },
    ];
  }

  async listVehicles(query: ListCatalogVehiclesQueryDto) {
    const region = query.region?.toUpperCase();
    const where: Prisma.VehicleWhereInput = {
      isAvailable: true,
      company: { status: CompanyStatus.ACTIVE },
      ...(query.category ? { categoryCode: query.category } : {}),
      ...(query.q
        ? {
            OR: [
              { make: { contains: query.q, mode: 'insensitive' } },
              { model: { contains: query.q, mode: 'insensitive' } },
              { company: { name: { contains: query.q, mode: 'insensitive' } } },
              { branch: { name: { contains: query.q, mode: 'insensitive' } } },
              {
                branch: {
                  cityCode: { contains: query.q, mode: 'insensitive' },
                },
              },
              {
                branch: {
                  regionCode: { contains: query.q, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
      ...(region ? { branch: { regionCode: region } } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.vehicle.findMany({
        where,
        select: {
          id: true,
          make: true,
          model: true,
          categoryCode: true,
          photoUrl: true,
          updatedAt: true,
          company: {
            select: { id: true, name: true, logoUrl: true, rating: true },
          },
          branch: {
            select: { id: true, name: true, cityCode: true, regionCode: true },
          },
        },
        orderBy: [{ company: { rating: 'desc' } }, { updatedAt: 'desc' }],
        take: query.take,
        skip: query.skip,
      }),
      this.prisma.vehicle.count({ where }),
    ]);

    return {
      rows: rows.map(({ updatedAt: _u, ...rest }) => ({
        ...rest,
        plateMasked: '***',
      })),
      total,
    };
  }
}
