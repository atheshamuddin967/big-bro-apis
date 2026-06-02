import { ConflictException } from '@nestjs/common';
import { CompanyAdminRole, CompanyStatus, UserRole } from '@prisma/client';
import { CompaniesService } from './companies.service';

describe('CompaniesService', () => {
  const dto = {
    name: 'Acme Security',
    licenseNumber: 'L-001',
    payoutMethod: { type: 'bank' },
    owner: { phone: '+2348011112222', fullName: 'Ada Owner' },
  };

  it('signup creates company and owner admin in one transaction', async () => {
    const tx = {
      user: { upsert: jest.fn().mockResolvedValue({ id: 'user-1' }) },
      company: {
        create: jest
          .fn()
          .mockResolvedValue({ id: 'company-1', name: dto.name }),
      },
      companyAdminUser: { create: jest.fn() },
    };
    const prisma = {
      companyAdminUser: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((cb) => cb(tx)),
    };
    const realtime = { emit: jest.fn() };
    const service = new CompaniesService(
      prisma as any,
      realtime as any,
      { record: jest.fn() } as any,
    );

    await expect(service.signup(dto)).resolves.toMatchObject({
      id: 'company-1',
    });
    expect(tx.user.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { phone: dto.owner.phone },
        update: expect.objectContaining({ role: UserRole.COMPANY_ADMIN }),
      }),
    );
    expect(tx.company.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ status: CompanyStatus.PENDING }),
    });
    expect(tx.companyAdminUser.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        companyId: 'company-1',
        role: CompanyAdminRole.OWNER,
      },
    });
    expect(realtime.emit).toHaveBeenCalledWith(
      'platform:admin',
      'company.verification-needed',
      expect.objectContaining({ companyId: 'company-1' }),
    );
  });

  it('signup rejects duplicate owner phone', async () => {
    const prisma = {
      companyAdminUser: {
        findFirst: jest.fn().mockResolvedValue({ id: 'admin-1' }),
      },
    };
    const service = new CompaniesService(
      prisma as any,
      { emit: jest.fn() } as any,
      { record: jest.fn() } as any,
    );

    await expect(service.signup(dto)).rejects.toThrow(ConflictException);
  });

  describe('upsertPricing', () => {
    const buildPrisma = (overrides: Record<string, unknown> = {}) => ({
      companyAdminUser: {
        findUnique: jest.fn().mockResolvedValue({ companyId: 'company-1' }),
      },
      platformConfig: {
        findUnique: jest.fn().mockResolvedValue({ value: { value: 100_000 } }),
      },
      companyPricing: {
        upsert: jest.fn((args: any) =>
          Promise.resolve({ id: 'p', ...args.create }),
        ),
      },
      auditLog: { create: jest.fn() },
      $transaction: jest.fn((cb: any) =>
        cb({
          companyPricing: {
            upsert: jest.fn((args: any) =>
              Promise.resolve({ id: 'p', ...args.create }),
            ),
          },
          auditLog: { create: jest.fn() },
        }),
      ),
      ...overrides,
    });

    const actor = { id: 'admin-1', role: UserRole.COMPANY_ADMIN };

    it('batched upsert within a single transaction + audit', async () => {
      const prisma = buildPrisma();
      const audit = { record: jest.fn() };
      const service = new CompaniesService(
        prisma as any,
        { emit: jest.fn() } as any,
        audit as any,
      );
      const out = await service.upsertPricing(actor, 'company-1', {
        rows: [
          {
            tierCode: 'STANDARD' as any,
            vehicleCategoryCode: 'SEDAN' as any,
            hourlyRateMinor: 250_000,
          },
          {
            tierCode: 'ELITE' as any,
            vehicleCategoryCode: 'SUV' as any,
            hourlyRateMinor: 500_000,
          },
        ],
      });
      expect(out.rows).toHaveLength(2);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'COMPANY_PRICING_UPDATED' }),
        expect.anything(),
      );
    });

    it('row below min rate rejected with PRICING_BELOW_MIN', async () => {
      const prisma = buildPrisma();
      const service = new CompaniesService(
        prisma as any,
        { emit: jest.fn() } as any,
        { record: jest.fn() } as any,
      );
      await expect(
        service.upsertPricing(actor, 'company-1', {
          rows: [
            {
              tierCode: 'STANDARD' as any,
              vehicleCategoryCode: 'SEDAN' as any,
              hourlyRateMinor: 1,
            },
          ],
        }),
      ).rejects.toMatchObject({
        response: { errorCode: 'PRICING_BELOW_MIN' },
      });
    });

    it('ownership mismatch rejected with Forbidden', async () => {
      const prisma = buildPrisma({
        companyAdminUser: {
          findUnique: jest.fn().mockResolvedValue({ companyId: 'company-99' }),
        },
      });
      const service = new CompaniesService(
        prisma as any,
        { emit: jest.fn() } as any,
        { record: jest.fn() } as any,
      );
      await expect(
        service.upsertPricing(actor, 'company-1', {
          rows: [
            {
              tierCode: 'STANDARD' as any,
              vehicleCategoryCode: 'NONE' as any,
              hourlyRateMinor: 0,
            },
          ],
        }),
      ).rejects.toMatchObject({
        response: { errorCode: 'FORBIDDEN_CROSS_COMPANY' },
      });
    });

    it('NONE category allowed to be 0', async () => {
      const prisma = buildPrisma();
      const service = new CompaniesService(
        prisma as any,
        { emit: jest.fn() } as any,
        { record: jest.fn() } as any,
      );
      await expect(
        service.upsertPricing(actor, 'company-1', {
          rows: [
            {
              tierCode: 'STANDARD' as any,
              vehicleCategoryCode: 'NONE' as any,
              hourlyRateMinor: 0,
            },
          ],
        }),
      ).resolves.toMatchObject({ rows: expect.any(Array) });
    });
  });
});
