import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { ListVehiclesQueryDto } from './dto/list-vehicles-query.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';

const ACTIVE_BOOKING_STATUSES = [
  'REQUESTED',
  'DISPATCHING',
  'ACCEPTED',
  'VEHICLE_ASSIGNED',
  'ON_WAY',
  'IN_PROGRESS',
] as const;

function normalizePlate(plate: string): string {
  return plate.trim().toUpperCase().replace(/\s+/g, ' ');
}

@Injectable()
export class VehiclesService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertCallerCanWriteCompany(
    actor: { id: string; role: UserRole },
    companyId: string,
  ): Promise<void> {
    if (actor.role === UserRole.PLATFORM_ADMIN) return;
    if (actor.role !== UserRole.COMPANY_ADMIN) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_ROLE',
        message: 'Only company admins may write vehicles',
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

  async list(
    actor: { id: string; role: UserRole },
    companyId: string,
    query: ListVehiclesQueryDto,
  ) {
    if (actor.role !== UserRole.PLATFORM_ADMIN) {
      await this.assertCallerCanWriteCompany(actor, companyId);
    }
    const where: Prisma.VehicleWhereInput = {
      companyId,
      ...(query.branchId ? { branchId: query.branchId } : {}),
      ...(query.categoryCode ? { categoryCode: query.categoryCode } : {}),
      ...(query.isAvailable !== undefined
        ? { isAvailable: query.isAvailable }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.vehicle.findMany({
        where,
        include: { branch: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        take: query.take,
        skip: query.skip,
      }),
      this.prisma.vehicle.count({ where }),
    ]);
    return { rows, total };
  }

  async getById(actor: { id: string; role: UserRole }, vehicleId: string) {
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      include: { branch: { select: { id: true, name: true } } },
    });
    if (!vehicle) {
      throw new NotFoundException({
        errorCode: 'VEHICLE_NOT_FOUND',
        message: 'Vehicle not found',
      });
    }
    if (actor.role !== UserRole.PLATFORM_ADMIN) {
      await this.assertCallerCanWriteCompany(actor, vehicle.companyId);
    }
    return vehicle;
  }

  async create(
    actor: { id: string; role: UserRole },
    companyId: string,
    dto: CreateVehicleDto,
  ) {
    await this.assertCallerCanWriteCompany(actor, companyId);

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

    const plate = normalizePlate(dto.plate);

    try {
      return await this.prisma.vehicle.create({
        data: {
          companyId,
          branchId: dto.branchId,
          categoryCode: dto.categoryCode,
          make: dto.make.trim(),
          model: dto.model.trim(),
          plate,
          photoUrl: dto.photoUrl,
          isAvailable: dto.isAvailable ?? true,
        },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException({
          errorCode: 'CONFLICT_PLATE_EXISTS',
          message: 'A vehicle with this plate already exists in this company',
        });
      }
      throw e;
    }
  }

  async update(
    actor: { id: string; role: UserRole },
    vehicleId: string,
    dto: UpdateVehicleDto,
  ) {
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { companyId: true },
    });
    if (!vehicle) {
      throw new NotFoundException({
        errorCode: 'VEHICLE_NOT_FOUND',
        message: 'Vehicle not found',
      });
    }
    await this.assertCallerCanWriteCompany(actor, vehicle.companyId);

    if (dto.branchId) {
      const branch = await this.prisma.companyBranch.findFirst({
        where: { id: dto.branchId, companyId: vehicle.companyId },
        select: { id: true },
      });
      if (!branch) {
        throw new BadRequestException({
          errorCode: 'BRANCH_COMPANY_MISMATCH',
          message: "Branch does not belong to this vehicle's company",
        });
      }
    }

    const data: Prisma.VehicleUpdateInput = {
      ...(dto.branchId ? { branch: { connect: { id: dto.branchId } } } : {}),
      ...(dto.categoryCode
        ? { category: { connect: { code: dto.categoryCode } } }
        : {}),
      ...(dto.make !== undefined ? { make: dto.make.trim() } : {}),
      ...(dto.model !== undefined ? { model: dto.model.trim() } : {}),
      ...(dto.plate !== undefined ? { plate: normalizePlate(dto.plate) } : {}),
      ...(dto.photoUrl !== undefined ? { photoUrl: dto.photoUrl } : {}),
      ...(dto.isAvailable !== undefined
        ? { isAvailable: dto.isAvailable }
        : {}),
    };

    try {
      return await this.prisma.vehicle.update({
        where: { id: vehicleId },
        data,
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException({
          errorCode: 'CONFLICT_PLATE_EXISTS',
          message: 'A vehicle with this plate already exists in this company',
        });
      }
      throw e;
    }
  }

  async remove(actor: { id: string; role: UserRole }, vehicleId: string) {
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { companyId: true },
    });
    if (!vehicle) {
      throw new NotFoundException({
        errorCode: 'VEHICLE_NOT_FOUND',
        message: 'Vehicle not found',
      });
    }
    await this.assertCallerCanWriteCompany(actor, vehicle.companyId);

    const activeAssignments = await this.prisma.bookingAssignment.count({
      where: {
        vehicleId,
        booking: {
          status: { in: ACTIVE_BOOKING_STATUSES as unknown as never },
        },
      },
    });
    if (activeAssignments > 0) {
      throw new ConflictException({
        errorCode: 'VEHICLE_IN_USE',
        message: 'Vehicle has active bookings; cannot delete',
      });
    }

    await this.prisma.vehicle.delete({ where: { id: vehicleId } });
    return { id: vehicleId };
  }
}
