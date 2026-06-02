import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  GuardDocumentType,
  GuardStatus,
  GuardTierCode,
  UserRole,
} from '@prisma/client';
import { GuardsService } from './guards.service';

describe('GuardsService', () => {
  const dto = {
    phone: '+2348012345678',
    fullName: 'Guard One',
    tierCode: GuardTierCode.STANDARD,
    branchId: 'branch-1',
  };

  const basePrisma = () => ({
    companyAdminUser: {
      findUnique: jest.fn().mockResolvedValue({ companyId: 'company-1' }),
    },
    companyBranch: {
      findFirst: jest.fn().mockResolvedValue({ id: 'branch-1' }),
    },
    guard: {
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn().mockResolvedValue({ companyId: 'company-1' }),
    },
    $transaction: jest.fn((cb) =>
      cb({
        user: { upsert: jest.fn().mockResolvedValue({ id: 'user-2' }) },
        guard: { create: jest.fn().mockResolvedValue({ id: 'guard-1' }) },
        guardDocument: {
          count: jest.fn().mockResolvedValue(0),
          create: jest.fn().mockResolvedValue({ id: 'doc-1' }),
        },
      }),
    ),
  });

  it('create writes User(GUARD) and Guard(PENDING_DOCS)', async () => {
    const prisma = basePrisma();
    const service = new GuardsService(prisma as any);

    await expect(
      service.create('company-1', 'admin-user-1', dto),
    ).resolves.toEqual({
      id: 'guard-1',
    });
    const tx = await prisma.$transaction.mock.calls[0][0]({
      user: { upsert: jest.fn().mockResolvedValue({ id: 'user-2' }) },
      guard: { create: jest.fn().mockResolvedValue({ id: 'guard-1' }) },
    });
    expect(tx).toEqual({ id: 'guard-1' });
  });

  it('create rejects cross-company writes', async () => {
    const prisma = basePrisma();
    const service = new GuardsService(prisma as any);

    await expect(
      service.create('company-2', 'admin-user-1', dto),
    ).rejects.toThrow(ForbiddenException);
  });

  it('create rejects branches outside the company', async () => {
    const prisma = basePrisma();
    prisma.companyBranch.findFirst.mockResolvedValue(null);
    const service = new GuardsService(prisma as any);

    await expect(
      service.create('company-1', 'admin-user-1', dto),
    ).rejects.toThrow(BadRequestException);
  });

  it('create rejects duplicate guard phones', async () => {
    const prisma = basePrisma();
    prisma.guard.findFirst.mockResolvedValue({ id: 'guard-existing' });
    const service = new GuardsService(prisma as any);

    await expect(
      service.create('company-1', 'admin-user-1', dto),
    ).rejects.toThrow(ConflictException);
  });

  it('addDocument inserts a document and rejects the seventh', async () => {
    const prisma = basePrisma();
    const service = new GuardsService(prisma as any);

    await expect(
      service.addDocument('guard-1', 'admin-user-1', {
        type: GuardDocumentType.ID,
        fileUrl: 'http://localhost/doc.pdf',
      }),
    ).resolves.toEqual({ id: 'doc-1' });

    prisma.$transaction.mockImplementationOnce((cb) =>
      cb({
        guardDocument: {
          count: jest.fn().mockResolvedValue(6),
          create: jest.fn(),
        },
      }),
    );
    await expect(
      service.addDocument('guard-1', 'admin-user-1', {
        type: GuardDocumentType.ID,
        fileUrl: 'http://localhost/doc.pdf',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('list — applies branchId+tierCode+status filters and pagination', async () => {
    const prisma = basePrisma() as any;
    prisma.guard.findMany = jest.fn().mockResolvedValue([{ id: 'g-1' }]);
    prisma.guard.count = jest.fn().mockResolvedValue(1);
    prisma.$transaction = jest.fn(async (ops: Promise<unknown>[]) =>
      Promise.all(ops),
    );
    const service = new GuardsService(prisma);
    const out = await service.list(
      { id: 'admin-user-1', role: UserRole.COMPANY_ADMIN },
      'company-1',
      {
        branchId: 'branch-1',
        tierCode: GuardTierCode.ELITE,
        status: GuardStatus.VERIFIED,
        isOnline: true,
        take: 25,
        skip: 0,
      } as any,
    );
    expect(out).toEqual({ rows: [{ id: 'g-1' }], total: 1 });
    expect(prisma.guard.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          companyId: 'company-1',
          branchId: 'branch-1',
          tierCode: GuardTierCode.ELITE,
          status: GuardStatus.VERIFIED,
          isOnline: true,
        },
        take: 25,
        skip: 0,
      }),
    );
  });

  it('updateMe — guard not verified cannot go online', async () => {
    const prisma = basePrisma() as any;
    prisma.guard.findUnique = jest.fn().mockResolvedValue({
      id: 'g-1',
      status: GuardStatus.PENDING_DOCS,
    });
    const service = new GuardsService(prisma);
    await expect(
      service.updateMe('user-1', { isOnline: true } as any),
    ).rejects.toMatchObject({ response: { errorCode: 'GUARD_NOT_VERIFIED' } });
  });

  it('updateMe — verified guard updates location + timestamp', async () => {
    const prisma = basePrisma() as any;
    prisma.guard.findUnique = jest.fn().mockResolvedValue({
      id: 'g-1',
      status: GuardStatus.VERIFIED,
    });
    prisma.guard.update = jest.fn().mockResolvedValue({ id: 'g-1' });
    const service = new GuardsService(prisma);
    await service.updateMe('user-1', {
      isOnline: true,
      currentLat: 6.5,
      currentLng: 3.3,
    } as any);
    expect(prisma.guard.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          isOnline: true,
          currentLat: 6.5,
          currentLng: 3.3,
          lastSeenAt: expect.any(Date),
        }),
      }),
    );
  });

  it('update — company admin updating other company throws Forbidden', async () => {
    const prisma = basePrisma() as any;
    prisma.guard.findUnique = jest.fn().mockResolvedValue({
      companyId: 'company-99',
    });
    const service = new GuardsService(prisma);
    await expect(
      service.update(
        { id: 'admin-user-1', role: UserRole.COMPANY_ADMIN },
        'g-1',
        { status: GuardStatus.SUSPENDED } as any,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('remove — guard with active booking throws GUARD_HAS_ACTIVE_BOOKING', async () => {
    const prisma = basePrisma() as any;
    prisma.guard.findUnique = jest.fn().mockResolvedValue({
      companyId: 'company-1',
    });
    prisma.bookingAssignment = { count: jest.fn().mockResolvedValue(1) };
    const service = new GuardsService(prisma);
    await expect(
      service.remove(
        { id: 'admin-user-1', role: UserRole.COMPANY_ADMIN },
        'g-1',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('getMe returns the caller guard or 404', async () => {
    const prisma = basePrisma();
    prisma.guard.findUnique.mockResolvedValueOnce({
      id: 'guard-1',
      status: GuardStatus.PENDING_DOCS,
      user: { role: UserRole.GUARD },
    });
    const service = new GuardsService(prisma as any);

    await expect(service.getMe('user-1')).resolves.toMatchObject({
      id: 'guard-1',
    });
    prisma.guard.findUnique.mockResolvedValueOnce(null);
    await expect(service.getMe('user-1')).rejects.toThrow(NotFoundException);
  });
});
