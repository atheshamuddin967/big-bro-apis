import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { GuardStatus, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateGuardDocumentDto } from './dto/create-guard-document.dto';
import { CreateGuardDto } from './dto/create-guard.dto';
import { ListGuardsQueryDto } from './dto/list-guards-query.dto';
import { UpdateGuardMeDto } from './dto/update-guard-me.dto';
import { UpdateGuardDto } from './dto/update-guard.dto';

const ACTIVE_BOOKING_STATUSES = [
  'REQUESTED',
  'DISPATCHING',
  'ACCEPTED',
  'VEHICLE_ASSIGNED',
  'ON_WAY',
  'IN_PROGRESS',
] as const;

@Injectable()
export class GuardsService {
  constructor(private readonly prisma: PrismaService) {}

  async getCallerCompanyId(userId: string): Promise<string> {
    const admin = await this.prisma.companyAdminUser.findUnique({
      where: { userId },
      select: { companyId: true },
    });

    if (!admin) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_CROSS_COMPANY',
        message: 'Caller is not a company admin',
      });
    }

    return admin.companyId;
  }

  async create(companyId: string, actorUserId: string, dto: CreateGuardDto) {
    const callerCompanyId = await this.getCallerCompanyId(actorUserId);
    if (callerCompanyId !== companyId) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_CROSS_COMPANY',
        message: 'Cannot write to another company',
      });
    }

    const branch = await this.prisma.companyBranch.findFirst({
      where: { id: dto.branchId, companyId },
      select: { id: true },
    });
    if (!branch) {
      throw new BadRequestException({
        errorCode: 'BRANCH_COMPANY_MISMATCH',
        message: 'Branch does not belong to this company',
      });
    }

    const existingGuard = await this.prisma.guard.findFirst({
      where: { user: { phone: dto.phone } },
      select: { id: true },
    });
    if (existingGuard) {
      throw new ConflictException({
        errorCode: 'CONFLICT_GUARD_EXISTS',
        message: 'A guard already exists for this phone',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { phone: dto.phone },
        update: { fullName: dto.fullName, role: UserRole.GUARD },
        create: {
          phone: dto.phone,
          fullName: dto.fullName,
          role: UserRole.GUARD,
        },
      });

      return tx.guard.create({
        data: {
          userId: user.id,
          companyId,
          branchId: dto.branchId,
          tierCode: dto.tierCode,
          status: GuardStatus.PENDING_DOCS,
        },
        include: { user: true },
      });
    });
  }

  async addDocument(
    guardId: string,
    actorUserId: string,
    dto: CreateGuardDocumentDto,
  ) {
    const callerCompanyId = await this.getCallerCompanyId(actorUserId);
    const guard = await this.prisma.guard.findUnique({
      where: { id: guardId },
      select: { companyId: true },
    });

    if (!guard) {
      throw new NotFoundException({
        errorCode: 'GUARD_NOT_FOUND',
        message: 'Guard not found',
      });
    }
    if (guard.companyId !== callerCompanyId) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_CROSS_COMPANY',
        message: 'Cannot write to another company',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const count = await tx.guardDocument.count({ where: { guardId } });
      if (count >= 6) {
        throw new BadRequestException({
          errorCode: 'LIMIT_EXCEEDED',
          message: 'A guard can have at most six documents',
        });
      }

      return tx.guardDocument.create({
        data: {
          guardId,
          type: dto.type,
          fileUrl: dto.fileUrl,
        },
      });
    });
  }

  async list(
    actor: { id: string; role: UserRole },
    companyId: string,
    query: ListGuardsQueryDto,
  ) {
    if (actor.role !== UserRole.PLATFORM_ADMIN) {
      const callerCompanyId = await this.getCallerCompanyId(actor.id);
      if (callerCompanyId !== companyId) {
        throw new ForbiddenException({
          errorCode: 'FORBIDDEN_CROSS_COMPANY',
          message: 'Cannot read another company',
        });
      }
    }
    const where: Prisma.GuardWhereInput = {
      companyId,
      ...(query.branchId ? { branchId: query.branchId } : {}),
      ...(query.tierCode ? { tierCode: query.tierCode } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.isOnline !== undefined ? { isOnline: query.isOnline } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.guard.findMany({
        where,
        include: {
          user: { select: { id: true, phone: true, fullName: true } },
          branch: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: query.take,
        skip: query.skip,
      }),
      this.prisma.guard.count({ where }),
    ]);
    return { rows, total };
  }

  async getById(actor: { id: string; role: UserRole }, guardId: string) {
    const guard = await this.prisma.guard.findUnique({
      where: { id: guardId },
      include: {
        user: { select: { id: true, phone: true, fullName: true } },
        branch: { select: { id: true, name: true } },
        documents: true,
      },
    });
    if (!guard) {
      throw new NotFoundException({
        errorCode: 'GUARD_NOT_FOUND',
        message: 'Guard not found',
      });
    }
    if (actor.role !== UserRole.PLATFORM_ADMIN) {
      const callerCompanyId = await this.getCallerCompanyId(actor.id);
      if (callerCompanyId !== guard.companyId) {
        throw new ForbiddenException({
          errorCode: 'FORBIDDEN_CROSS_COMPANY',
          message: 'Cannot read another company',
        });
      }
    }
    return guard;
  }

  async update(
    actor: { id: string; role: UserRole },
    guardId: string,
    dto: UpdateGuardDto,
  ) {
    const guard = await this.prisma.guard.findUnique({
      where: { id: guardId },
      select: { companyId: true },
    });
    if (!guard) {
      throw new NotFoundException({
        errorCode: 'GUARD_NOT_FOUND',
        message: 'Guard not found',
      });
    }
    if (actor.role !== UserRole.PLATFORM_ADMIN) {
      const callerCompanyId = await this.getCallerCompanyId(actor.id);
      if (callerCompanyId !== guard.companyId) {
        throw new ForbiddenException({
          errorCode: 'FORBIDDEN_CROSS_COMPANY',
          message: 'Cannot write to another company',
        });
      }
    }
    if (dto.branchId) {
      const branch = await this.prisma.companyBranch.findFirst({
        where: { id: dto.branchId, companyId: guard.companyId },
        select: { id: true },
      });
      if (!branch) {
        throw new BadRequestException({
          errorCode: 'BRANCH_COMPANY_MISMATCH',
          message: "Branch does not belong to this guard's company",
        });
      }
    }
    return this.prisma.guard.update({
      where: { id: guardId },
      data: {
        ...(dto.branchId ? { branchId: dto.branchId } : {}),
        ...(dto.tierCode ? { tierCode: dto.tierCode } : {}),
        ...(dto.status ? { status: dto.status } : {}),
      },
    });
  }

  async updateMe(userId: string, dto: UpdateGuardMeDto) {
    const guard = await this.prisma.guard.findUnique({
      where: { userId },
      select: { id: true, status: true },
    });
    if (!guard) {
      throw new NotFoundException({
        errorCode: 'GUARD_NOT_FOUND',
        message: 'Guard not found',
      });
    }
    if (dto.isOnline === true && guard.status !== GuardStatus.VERIFIED) {
      throw new BadRequestException({
        errorCode: 'GUARD_NOT_VERIFIED',
        message: 'Cannot go online before verification',
      });
    }
    return this.prisma.guard.update({
      where: { id: guard.id },
      data: {
        ...(dto.isOnline !== undefined ? { isOnline: dto.isOnline } : {}),
        ...(dto.currentLat !== undefined ? { currentLat: dto.currentLat } : {}),
        ...(dto.currentLng !== undefined ? { currentLng: dto.currentLng } : {}),
        ...(dto.currentLat !== undefined || dto.currentLng !== undefined
          ? { lastSeenAt: new Date() }
          : {}),
      },
    });
  }

  async remove(actor: { id: string; role: UserRole }, guardId: string) {
    const guard = await this.prisma.guard.findUnique({
      where: { id: guardId },
      select: { companyId: true },
    });
    if (!guard) {
      throw new NotFoundException({
        errorCode: 'GUARD_NOT_FOUND',
        message: 'Guard not found',
      });
    }
    if (actor.role !== UserRole.PLATFORM_ADMIN) {
      const callerCompanyId = await this.getCallerCompanyId(actor.id);
      if (callerCompanyId !== guard.companyId) {
        throw new ForbiddenException({
          errorCode: 'FORBIDDEN_CROSS_COMPANY',
          message: 'Cannot delete in another company',
        });
      }
    }
    const activeAssignments = await this.prisma.bookingAssignment.count({
      where: {
        guardId,
        booking: {
          status: { in: ACTIVE_BOOKING_STATUSES as unknown as never },
        },
      },
    });
    if (activeAssignments > 0) {
      throw new ConflictException({
        errorCode: 'GUARD_HAS_ACTIVE_BOOKING',
        message: 'Guard has active bookings; cannot delete',
      });
    }
    await this.prisma.guard.delete({ where: { id: guardId } });
    return { id: guardId };
  }

  async getMe(userId: string) {
    const guard = await this.prisma.guard.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, phone: true, fullName: true, role: true } },
        documents: true,
      },
    });

    if (!guard) {
      throw new NotFoundException({
        errorCode: 'GUARD_NOT_FOUND',
        message: 'Guard not found',
      });
    }

    return guard;
  }

  async listMyVehicles(userId: string) {
    const guard = await this.prisma.guard.findUnique({
      where: { userId },
      select: { id: true, companyId: true, branchId: true },
    });
    if (!guard) {
      throw new NotFoundException({
        errorCode: 'GUARD_NOT_FOUND',
        message: 'Guard not found',
      });
    }

    const vehicles = await this.prisma.vehicle.findMany({
      where: {
        companyId: guard.companyId,
        isAvailable: true,
      },
      select: {
        id: true,
        plate: true,
        make: true,
        model: true,
        categoryCode: true,
        branchId: true,
      },
      orderBy: [{ branchId: 'asc' }, { plate: 'asc' }],
    });

    return { rows: vehicles, total: vehicles.length };
  }

  async listPublic(query: {
    companyId?: string;
    regionCode?: string;
    tier?: import('@prisma/client').GuardTierCode;
    take: number;
    skip: number;
  }) {
    const where: Prisma.GuardWhereInput = {
      status: GuardStatus.ACTIVE,
      ...(query.companyId ? { companyId: query.companyId } : {}),
      ...(query.tier ? { tierCode: query.tier } : {}),
      ...(query.regionCode
        ? { branch: { regionCode: query.regionCode.toUpperCase() } }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.guard.findMany({
        where,
        select: {
          id: true,
          tierCode: true,
          isOnline: true,
          avgRating: true,
          totalJobs: true,
          user: { select: { fullName: true, photoUrl: true } },
          company: {
            select: { id: true, name: true, logoUrl: true, rating: true },
          },
          branch: {
            select: { id: true, name: true, cityCode: true, regionCode: true },
          },
        },
        orderBy: [{ avgRating: 'desc' }, { totalJobs: 'desc' }],
        take: query.take,
        skip: query.skip,
      }),
      this.prisma.guard.count({ where }),
    ]);

    return {
      rows: rows.map((row) => ({
        id: row.id,
        fullName: row.user.fullName,
        photoUrl: row.user.photoUrl,
        tierCode: row.tierCode,
        isOnline: row.isOnline,
        avgRating: row.avgRating,
        totalJobs: row.totalJobs,
        company: row.company,
        branch: row.branch,
      })),
      total,
    };
  }
}
