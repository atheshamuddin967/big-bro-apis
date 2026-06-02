import { BadRequestException } from '@nestjs/common';
import { CompanyStatus, GuardStatus } from '@prisma/client';
import { PlatformAdminService } from './platform-admin.service';

describe('PlatformAdminService', () => {
  const tx = {
    company: { update: jest.fn().mockResolvedValue({ id: 'company-1' }) },
    guard: { update: jest.fn().mockResolvedValue({ id: 'guard-1' }) },
    guardDocument: { updateMany: jest.fn() },
    platformConfig: {
      upsert: jest.fn().mockResolvedValue({
        key: 'surge.bands',
        value: { version: 1, peakBands: [], supplyBands: [] },
      }),
    },
    auditLog: { create: jest.fn() },
  };

  const makeService = () => {
    const prisma = {
      company: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'company-1',
          status: CompanyStatus.PENDING,
        }),
      },
      guard: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'guard-1',
          status: GuardStatus.PENDING_DOCS,
          documents: [{ id: 'doc-1' }],
        }),
      },
      $transaction: jest.fn((cb) => cb(tx)),
    };
    const audit = { record: jest.fn() };
    const surgeConfig = {
      parseConfig: jest.fn((value) => value),
      replaceCache: jest.fn((value) => value),
      toJson: jest.fn((value) => value),
      getConfig: jest.fn(() => ({
        version: 1,
        peakBands: [],
        supplyBands: [],
      })),
    };
    return {
      service: new PlatformAdminService(
        prisma as any,
        audit as any,
        surgeConfig as any,
      ),
      prisma,
      audit,
      surgeConfig,
    };
  };

  it('activate flips PENDING to ACTIVE and audits', async () => {
    const { service, audit } = makeService();

    await expect(
      service.activateCompany('company-1', 'admin-1'),
    ).resolves.toEqual({
      id: 'company-1',
    });
    expect(tx.company.update).toHaveBeenCalledWith({
      where: { id: 'company-1' },
      data: { status: CompanyStatus.ACTIVE },
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'company.activate' }),
      tx,
    );
  });

  it('suspend rejects non-ACTIVE companies', async () => {
    const { service } = makeService();

    await expect(
      service.suspendCompany('company-1', 'admin-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('verifyGuard flips status, stamps documents, and audits', async () => {
    const { service, audit } = makeService();

    await expect(service.verifyGuard('guard-1', 'admin-1')).resolves.toEqual({
      id: 'guard-1',
    });
    expect(tx.guard.update).toHaveBeenCalledWith({
      where: { id: 'guard-1' },
      data: { status: GuardStatus.VERIFIED },
    });
    expect(tx.guardDocument.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { guardId: 'guard-1' } }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'guard.verify' }),
      tx,
    );
  });

  it('verifyGuard rejects guards without documents', async () => {
    const { service, prisma } = makeService();
    prisma.guard.findUnique.mockResolvedValueOnce({
      id: 'guard-1',
      status: GuardStatus.PENDING_DOCS,
      documents: [],
    });

    await expect(service.verifyGuard('guard-1', 'admin-1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('platform-admin update records audit log', async () => {
    const { service, audit, surgeConfig } = makeService();
    const dto = { version: 1 as const, peakBands: [], supplyBands: [] };

    await expect(service.updateSurgeConfig(dto, 'admin-1')).resolves.toEqual(
      dto,
    );
    expect(tx.platformConfig.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { key: 'surge.bands' },
        update: expect.objectContaining({ updatedBy: 'admin-1' }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'platform_config.surge.update' }),
      tx,
    );
    expect(surgeConfig.replaceCache).toHaveBeenCalledWith(dto);
  });
});
