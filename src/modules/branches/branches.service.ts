import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { isCanonicalRegion } from '../../common/data/regions';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

@Injectable()
export class BranchesService {
  constructor(private readonly prisma: PrismaService) {}

  private assertCanonicalRegion(regionCode: string, cityCode: string): void {
    if (!isCanonicalRegion(regionCode, cityCode)) {
      throw new BadRequestException({
        errorCode: 'INVALID_REGION',
        message: 'regionCode/cityCode pair is not in the canonical list',
      });
    }
  }

  private assertRadiusRange(base: number, max: number): void {
    if (max < base) {
      throw new BadRequestException({
        errorCode: 'INVALID_RADIUS_RANGE',
        message: 'dispatchMaxRadiusKm must be >= dispatchBaseRadiusKm',
      });
    }
  }

  private async assertCallerCanWriteCompany(
    actor: { id: string; role: UserRole },
    companyId: string,
  ): Promise<void> {
    if (actor.role === UserRole.PLATFORM_ADMIN) return;
    if (actor.role !== UserRole.COMPANY_ADMIN) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_ROLE',
        message: 'Only company admins may write branches',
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

  async list(actor: { id: string; role: UserRole }, companyId: string) {
    if (actor.role !== UserRole.PLATFORM_ADMIN) {
      await this.assertCallerCanWriteCompany(actor, companyId);
    }
    return this.prisma.companyBranch.findMany({
      where: { companyId },
      orderBy: { name: 'asc' },
    });
  }

  async create(
    actor: { id: string; role: UserRole },
    companyId: string,
    dto: CreateBranchDto,
  ) {
    await this.assertCallerCanWriteCompany(actor, companyId);
    const cityCode = dto.cityCode.toUpperCase();
    const regionCode = dto.regionCode.toUpperCase();
    this.assertCanonicalRegion(regionCode, cityCode);
    this.assertRadiusRange(dto.dispatchBaseRadiusKm, dto.dispatchMaxRadiusKm);

    return this.prisma.companyBranch.create({
      data: {
        companyId,
        name: dto.name.trim(),
        cityCode,
        regionCode,
        dispatchBaseRadiusKm: dto.dispatchBaseRadiusKm,
        dispatchMaxRadiusKm: dto.dispatchMaxRadiusKm,
      },
    });
  }

  async update(
    actor: { id: string; role: UserRole },
    companyId: string,
    branchId: string,
    dto: UpdateBranchDto,
  ) {
    await this.assertCallerCanWriteCompany(actor, companyId);

    const branch = await this.prisma.companyBranch.findUnique({
      where: { id: branchId },
      select: {
        companyId: true,
        dispatchBaseRadiusKm: true,
        dispatchMaxRadiusKm: true,
      },
    });
    if (!branch || branch.companyId !== companyId) {
      throw new NotFoundException({
        errorCode: 'BRANCH_NOT_FOUND',
        message: 'Branch not found for this company',
      });
    }

    const nextRegion = dto.regionCode ? dto.regionCode.toUpperCase() : null;
    const nextCity = dto.cityCode ? dto.cityCode.toUpperCase() : null;
    if (nextRegion && nextCity) {
      this.assertCanonicalRegion(nextRegion, nextCity);
    } else if (nextRegion || nextCity) {
      throw new BadRequestException({
        errorCode: 'INVALID_REGION',
        message: 'regionCode and cityCode must be updated together',
      });
    }

    const base = dto.dispatchBaseRadiusKm ?? branch.dispatchBaseRadiusKm;
    const max = dto.dispatchMaxRadiusKm ?? branch.dispatchMaxRadiusKm;
    this.assertRadiusRange(base, max);

    return this.prisma.companyBranch.update({
      where: { id: branchId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(nextCity ? { cityCode: nextCity } : {}),
        ...(nextRegion ? { regionCode: nextRegion } : {}),
        ...(dto.dispatchBaseRadiusKm !== undefined
          ? { dispatchBaseRadiusKm: dto.dispatchBaseRadiusKm }
          : {}),
        ...(dto.dispatchMaxRadiusKm !== undefined
          ? { dispatchMaxRadiusKm: dto.dispatchMaxRadiusKm }
          : {}),
      },
    });
  }

  async remove(
    actor: { id: string; role: UserRole },
    companyId: string,
    branchId: string,
  ): Promise<{ id: string }> {
    await this.assertCallerCanWriteCompany(actor, companyId);

    const branch = await this.prisma.companyBranch.findUnique({
      where: { id: branchId },
      select: { companyId: true },
    });
    if (!branch || branch.companyId !== companyId) {
      throw new NotFoundException({
        errorCode: 'BRANCH_NOT_FOUND',
        message: 'Branch not found for this company',
      });
    }

    const [guardCount, vehicleCount] = await Promise.all([
      this.prisma.guard.count({ where: { branchId } }),
      this.prisma.vehicle.count({ where: { branchId } }),
    ]);
    if (guardCount + vehicleCount > 0) {
      throw new ConflictException({
        errorCode: 'BRANCH_IN_USE',
        message: 'Branch has guards or vehicles; reassign before deletion',
        details: { guardCount, vehicleCount },
      });
    }

    await this.prisma.companyBranch.delete({ where: { id: branchId } });
    return { id: branchId };
  }
}
