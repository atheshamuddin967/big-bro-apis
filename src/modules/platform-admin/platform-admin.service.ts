import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CompanyStatus, GuardStatus, Prisma } from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { UpdateSurgeConfigDto } from '../pricing/dto/update-surge-config.dto';
import { SURGE_CONFIG_KEY } from '../pricing/surge-config';
import { SurgeConfigService } from '../pricing/surge-config.service';

@Injectable()
export class PlatformAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly surgeConfig: SurgeConfigService,
  ) {}

  async listCompanies() {
    return this.prisma.company.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        admins: {
          include: { user: { select: { phone: true, fullName: true } } },
          take: 1,
        },
        _count: { select: { guards: true, vehicles: true } },
      },
    });
  }

  async listGuards(status?: GuardStatus) {
    const where: Prisma.GuardWhereInput = {};
    if (status) where.status = status;
    return this.prisma.guard.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { phone: true, fullName: true } },
        branch: { select: { name: true, cityCode: true } },
        company: { select: { id: true, name: true } },
        _count: { select: { documents: true } },
      },
    });
  }

  async listAuditLogs() {
    return this.prisma.auditLog.findMany({
      orderBy: { at: 'desc' },
      take: 100,
      include: {
        actor: { select: { id: true, phone: true, fullName: true } },
      },
    });
  }

  async updateSurgeConfig(dto: UpdateSurgeConfigDto, actorUserId: string) {
    const parsed = this.surgeConfig.parseConfig(dto);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.platformConfig.upsert({
        where: { key: SURGE_CONFIG_KEY },
        create: {
          key: SURGE_CONFIG_KEY,
          value: this.surgeConfig.toJson(parsed),
          updatedBy: actorUserId,
        },
        update: {
          value: this.surgeConfig.toJson(parsed),
          updatedBy: actorUserId,
        },
      });
      await this.audit.record(
        {
          actorUserId,
          action: 'platform_config.surge.update',
          targetType: 'PlatformConfig',
          targetId: SURGE_CONFIG_KEY,
          payload: { version: parsed.version } as Prisma.InputJsonValue,
        },
        tx,
      );
      this.surgeConfig.replaceCache(updated.value);
      return this.surgeConfig.getConfig();
    });
  }

  async activateCompany(companyId: string, actorUserId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });
    if (!company) {
      throw new NotFoundException({
        errorCode: 'COMPANY_NOT_FOUND',
        message: 'Company not found',
      });
    }
    const activatableStatuses: CompanyStatus[] = [
      CompanyStatus.PENDING,
      CompanyStatus.SUSPENDED,
    ];
    if (!activatableStatuses.includes(company.status)) {
      throw new BadRequestException({
        errorCode: 'COMPANY_ACTIVATE_INVALID',
        message: 'Company cannot be activated from its current status',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.company.update({
        where: { id: companyId },
        data: { status: CompanyStatus.ACTIVE },
      });
      await this.audit.record(
        {
          actorUserId,
          action: 'company.activate',
          targetType: 'Company',
          targetId: companyId,
          payload: { from: company.status, to: CompanyStatus.ACTIVE },
        },
        tx,
      );
      return updated;
    });
  }

  async suspendCompany(companyId: string, actorUserId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });
    if (!company) {
      throw new NotFoundException({
        errorCode: 'COMPANY_NOT_FOUND',
        message: 'Company not found',
      });
    }
    if (company.status !== CompanyStatus.ACTIVE) {
      throw new BadRequestException({
        errorCode: 'COMPANY_SUSPEND_INVALID',
        message: 'Company cannot be suspended from its current status',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.company.update({
        where: { id: companyId },
        data: { status: CompanyStatus.SUSPENDED },
      });
      await this.audit.record(
        {
          actorUserId,
          action: 'company.suspend',
          targetType: 'Company',
          targetId: companyId,
          payload: { from: company.status, to: CompanyStatus.SUSPENDED },
        },
        tx,
      );
      return updated;
    });
  }

  async verifyGuard(guardId: string, actorUserId: string) {
    const guard = await this.prisma.guard.findUnique({
      where: { id: guardId },
      include: { documents: true },
    });
    if (!guard) {
      throw new NotFoundException({
        errorCode: 'GUARD_NOT_FOUND',
        message: 'Guard not found',
      });
    }
    if (guard.status === GuardStatus.VERIFIED) {
      throw new BadRequestException({
        errorCode: 'GUARD_ALREADY_VERIFIED',
        message: 'Guard is already verified',
      });
    }
    if (guard.documents.length === 0) {
      throw new BadRequestException({
        errorCode: 'GUARD_NO_DOCUMENTS',
        message: 'Guard has no uploaded documents',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const updated = await tx.guard.update({
        where: { id: guardId },
        data: { status: GuardStatus.VERIFIED },
      });
      await tx.guardDocument.updateMany({
        where: { guardId },
        data: { verifiedAt: now, verifiedBy: actorUserId },
      });
      await this.audit.record(
        {
          actorUserId,
          action: 'guard.verify',
          targetType: 'Guard',
          targetId: guardId,
          payload: { documentCount: guard.documents.length },
        },
        tx,
      );
      return updated;
    });
  }
}
