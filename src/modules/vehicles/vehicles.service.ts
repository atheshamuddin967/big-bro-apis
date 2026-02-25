import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../users/prisma.service';
import { CreateVehicleDto, UpdateVehicleDto } from './dto/vehicle.dto';

@Injectable()
export class VehiclesService {
  constructor(private prisma: PrismaService) {}

  /**
   * Create a new vehicle (Company Admin only)
   * POST /v1/vehicles
   */
  async create(userId: string, dto: CreateVehicleDto) {
    // Get the user's company
    const company = await this.prisma.company.findFirst({
      where: { userId },
    });

    if (!company) {
      throw new ForbiddenException(
        'You must be associated with a company to create vehicles',
      );
    }

    const vehicle = await this.prisma.vehicle.create({
      data: {
        model: dto.model,
        imageUrl: dto.imageUrl,
        hourlyRate: dto.hourlyRate,
        description: dto.description,
        companyId: company.id,
      },
    });

    return vehicle;
  }

  /**
   * Get all vehicles
   * GET /v1/vehicles
   */
  async findAll(companyId?: string) {
    const where: any = {};

    if (companyId) {
      where.companyId = companyId;
    }

    const vehicles = await this.prisma.vehicle.findMany({
      where,
      include: {
        company: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return vehicles;
  }

  /**
   * Get a single vehicle by ID
   * GET /v1/vehicles/:id
   */
  async findOne(id: string) {
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id },
      include: {
        company: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    return vehicle;
  }

  /**
   * Update a vehicle (Company Admin only)
   * PATCH /v1/vehicles/:id
   */
  async update(id: string, userId: string, dto: UpdateVehicleDto) {
    // Get the vehicle
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id },
    });

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    // Verify user owns this vehicle's company
    const company = await this.prisma.company.findFirst({
      where: { userId },
    });

    if (!company || vehicle.companyId !== company.id) {
      throw new ForbiddenException(
        'You do not have permission to update this vehicle',
      );
    }

    const updatedVehicle = await this.prisma.vehicle.update({
      where: { id },
      data: dto,
    });

    return updatedVehicle;
  }

  /**
   * Delete a vehicle (Company Admin only)
   * DELETE /v1/vehicles/:id
   */
  async remove(id: string, userId: string) {
    // Get the vehicle
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id },
    });

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    // Verify user owns this vehicle's company
    const company = await this.prisma.company.findFirst({
      where: { userId },
    });

    if (!company || vehicle.companyId !== company.id) {
      throw new ForbiddenException(
        'You do not have permission to delete this vehicle',
      );
    }

    await this.prisma.vehicle.delete({
      where: { id },
    });

    return { message: 'Vehicle deleted successfully' };
  }

  /**
   * Toggle vehicle availability (Company Admin only)
   * PATCH /v1/vehicles/:id/toggle
   */
  async toggleAvailability(id: string, userId: string) {
    // Get the vehicle
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id },
    });

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    // Verify user owns this vehicle's company
    const company = await this.prisma.company.findFirst({
      where: { userId },
    });

    if (!company || vehicle.companyId !== company.id) {
      throw new ForbiddenException(
        'You do not have permission to update this vehicle',
      );
    }

    // Note: Vehicle model doesn't have isAvailable field
    // This would need to be added to the schema first
    // For now, just return the vehicle
    return vehicle;
  }
}
