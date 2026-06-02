import { CompanyStatus, VehicleCategoryCode } from '@prisma/client';
import { CatalogService } from './catalog.service';

describe('CatalogService', () => {
  const sampleRow = {
    id: 'v-1',
    make: 'Toyota',
    model: 'Land Cruiser',
    categoryCode: VehicleCategoryCode.SUV,
    photoUrl: 'http://example.com/v.jpg',
    updatedAt: new Date(),
    company: {
      id: 'c-1',
      name: 'Acme Sec',
      logoUrl: 'http://example.com/l.png',
      rating: 4.5,
    },
    branch: {
      id: 'b-1',
      name: 'Lagos HQ',
      cityCode: 'LOS',
      regionCode: 'NG-LA',
    },
  };

  const buildPrisma = () => ({
    vehicle: {
      findMany: jest.fn().mockResolvedValue([sampleRow]),
      count: jest.fn().mockResolvedValue(1),
    },
    $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
  });

  it('list — masks plates and returns expected shape', async () => {
    const prisma = buildPrisma();
    const service = new CatalogService(prisma as any);
    const out = await service.listVehicles({ take: 20, skip: 0 } as any);
    expect(out.total).toBe(1);
    expect(out.rows[0]).toMatchObject({
      id: 'v-1',
      plateMasked: '***',
      company: { name: 'Acme Sec' },
    });
    expect((out.rows[0] as Record<string, unknown>).updatedAt).toBeUndefined();
  });

  it('list — filters by category, q, region and ACTIVE companies', async () => {
    const prisma = buildPrisma();
    const service = new CatalogService(prisma as any);
    await service.listVehicles({
      q: 'land',
      category: VehicleCategoryCode.SUV,
      region: 'ng-la',
      take: 10,
      skip: 0,
    } as any);
    expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isAvailable: true,
          company: { status: CompanyStatus.ACTIVE },
          categoryCode: VehicleCategoryCode.SUV,
          OR: expect.arrayContaining([
            { make: { contains: 'land', mode: 'insensitive' } },
            { model: { contains: 'land', mode: 'insensitive' } },
            { company: { name: { contains: 'land', mode: 'insensitive' } } },
            { branch: { name: { contains: 'land', mode: 'insensitive' } } },
            { branch: { cityCode: { contains: 'land', mode: 'insensitive' } } },
            {
              branch: {
                regionCode: { contains: 'land', mode: 'insensitive' },
              },
            },
          ]),
          branch: { regionCode: 'NG-LA' },
        }),
      }),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('list — sorts company.rating DESC then updatedAt DESC', async () => {
    const prisma = buildPrisma();
    const service = new CatalogService(prisma as any);
    await service.listVehicles({ take: 20, skip: 0 } as any);
    expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ company: { rating: 'desc' } }, { updatedAt: 'desc' }],
      }),
    );
  });
});
