import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole, VehicleCategoryCode } from '@prisma/client';
import { VehiclesService } from './vehicles.service';

describe('VehiclesService', () => {
  const adminActor = { id: 'admin-1', role: UserRole.COMPANY_ADMIN };
  const dto = {
    branchId: 'branch-1',
    categoryCode: VehicleCategoryCode.SUV,
    make: 'Toyota',
    model: 'Land Cruiser',
    plate: 'abc-123',
  };

  const basePrisma = () => ({
    companyAdminUser: {
      findUnique: jest.fn().mockResolvedValue({ companyId: 'company-1' }),
    },
    companyBranch: {
      findFirst: jest.fn().mockResolvedValue({ id: 'branch-1' }),
    },
    vehicle: {
      create: jest.fn().mockResolvedValue({ id: 'v-1', plate: 'ABC-123' }),
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      update: jest.fn(),
      delete: jest.fn().mockResolvedValue({}),
    },
    bookingAssignment: { count: jest.fn().mockResolvedValue(0) },
    $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
  });

  it('create — happy path persists normalized plate', async () => {
    const prisma = basePrisma();
    const service = new VehiclesService(prisma as any);
    const out = await service.create(adminActor, 'company-1', dto as any);
    expect(prisma.vehicle.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ plate: 'ABC-123' }),
    });
    expect(out).toMatchObject({ id: 'v-1' });
  });

  it('create — duplicate plate within same company throws CONFLICT_PLATE_EXISTS', async () => {
    const prisma = basePrisma();
    prisma.vehicle.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('uniq', {
        code: 'P2002',
        clientVersion: '7',
      } as any),
    );
    const service = new VehiclesService(prisma as any);
    await expect(
      service.create(adminActor, 'company-1', dto as any),
    ).rejects.toMatchObject({
      response: { errorCode: 'CONFLICT_PLATE_EXISTS' },
    });
  });

  it('create — branch not in company throws BRANCH_COMPANY_MISMATCH', async () => {
    const prisma = basePrisma();
    prisma.companyBranch.findFirst.mockResolvedValue(null);
    const service = new VehiclesService(prisma as any);
    await expect(
      service.create(adminActor, 'company-1', dto as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('create — cross-company forbidden', async () => {
    const prisma = basePrisma();
    prisma.companyAdminUser.findUnique.mockResolvedValue({
      companyId: 'company-99',
    });
    const service = new VehiclesService(prisma as any);
    await expect(
      service.create(adminActor, 'company-1', dto as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('list — filters by branchId + categoryCode + isAvailable', async () => {
    const prisma = basePrisma();
    prisma.vehicle.findMany.mockResolvedValue([{ id: 'v-1' }]);
    prisma.vehicle.count.mockResolvedValue(1);
    const service = new VehiclesService(prisma as any);
    const out = await service.list(adminActor, 'company-1', {
      branchId: 'branch-1',
      categoryCode: VehicleCategoryCode.SUV,
      isAvailable: true,
      take: 20,
      skip: 0,
    } as any);
    expect(out).toEqual({ rows: [{ id: 'v-1' }], total: 1 });
    expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          companyId: 'company-1',
          branchId: 'branch-1',
          categoryCode: VehicleCategoryCode.SUV,
          isAvailable: true,
        },
      }),
    );
  });

  it('remove — vehicle in active booking throws VEHICLE_IN_USE', async () => {
    const prisma = basePrisma();
    prisma.vehicle.findUnique.mockResolvedValue({ companyId: 'company-1' });
    prisma.bookingAssignment.count.mockResolvedValue(2);
    const service = new VehiclesService(prisma as any);
    await expect(service.remove(adminActor, 'v-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('remove — missing vehicle throws NotFound', async () => {
    const prisma = basePrisma();
    prisma.vehicle.findUnique.mockResolvedValue(null);
    const service = new VehiclesService(prisma as any);
    await expect(service.remove(adminActor, 'v-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
