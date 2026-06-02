import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { BranchesService } from './branches.service';

describe('BranchesService', () => {
  const actor = { id: 'user-1', role: UserRole.COMPANY_ADMIN };
  const validDto = {
    name: 'Lagos HQ',
    cityCode: 'LOS',
    regionCode: 'NG-LA',
    dispatchBaseRadiusKm: 5,
    dispatchMaxRadiusKm: 15,
  };

  const basePrisma = () => ({
    companyAdminUser: {
      findUnique: jest.fn().mockResolvedValue({ companyId: 'company-1' }),
    },
    companyBranch: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn().mockResolvedValue({}),
    },
    guard: { count: jest.fn().mockResolvedValue(0) },
    vehicle: { count: jest.fn().mockResolvedValue(0) },
  });

  it('create — happy path persists branch with normalized region/city codes', async () => {
    const prisma = basePrisma();
    prisma.companyBranch.create.mockResolvedValue({ id: 'b-1' });
    const service = new BranchesService(prisma as any);

    await service.create(actor, 'company-1', {
      ...validDto,
      cityCode: 'los',
      regionCode: 'ng-la',
    });

    expect(prisma.companyBranch.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ cityCode: 'LOS', regionCode: 'NG-LA' }),
    });
  });

  it('create — invalid regionCode throws INVALID_REGION', async () => {
    const prisma = basePrisma();
    const service = new BranchesService(prisma as any);
    await expect(
      service.create(actor, 'company-1', { ...validDto, regionCode: 'XX-YY' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('create — max < base throws INVALID_RADIUS_RANGE', async () => {
    const prisma = basePrisma();
    const service = new BranchesService(prisma as any);
    await expect(
      service.create(actor, 'company-1', {
        ...validDto,
        dispatchBaseRadiusKm: 20,
        dispatchMaxRadiusKm: 10,
      }),
    ).rejects.toMatchObject({
      response: { errorCode: 'INVALID_RADIUS_RANGE' },
    });
  });

  it('create — ownership mismatch throws Forbidden', async () => {
    const prisma = basePrisma();
    prisma.companyAdminUser.findUnique.mockResolvedValue({
      companyId: 'company-99',
    });
    const service = new BranchesService(prisma as any);
    await expect(
      service.create(actor, 'company-1', validDto),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('delete — branch referenced by a Guard throws BRANCH_IN_USE', async () => {
    const prisma = basePrisma();
    prisma.companyBranch.findUnique.mockResolvedValue({
      companyId: 'company-1',
    });
    prisma.guard.count.mockResolvedValue(2);
    const service = new BranchesService(prisma as any);
    await expect(
      service.remove(actor, 'company-1', 'b-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('delete — missing branch throws NotFound', async () => {
    const prisma = basePrisma();
    prisma.companyBranch.findUnique.mockResolvedValue(null);
    const service = new BranchesService(prisma as any);
    await expect(
      service.remove(actor, 'company-1', 'b-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('list — platform admin can list any company', async () => {
    const prisma = basePrisma();
    const service = new BranchesService(prisma as any);
    await service.list(
      { id: 'pa-1', role: UserRole.PLATFORM_ADMIN },
      'company-99',
    );
    expect(prisma.companyBranch.findMany).toHaveBeenCalledWith({
      where: { companyId: 'company-99' },
      orderBy: { name: 'asc' },
    });
  });
});
