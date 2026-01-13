import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../users/prisma.service';
import { Prisma, Guard } from '@prisma/client';

@Injectable()
export class GuardsService {
  constructor(private prisma: PrismaService) {}

  async findAll(params: {
    skip?: number;
    take?: number;
    companyId?: string;
    isAvailable?: boolean;
  }): Promise<Guard[]> {
    const { skip, take, companyId, isAvailable } = params;
    return this.prisma.guard.findMany({
      skip,
      take,
      where: {
        companyId,
        isAvailable,
      },
      include: {
        company: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string): Promise<Guard | null> {
    const guard = await this.prisma.guard.findUnique({
      where: { id },
      include: {
        company: {
          select: { id: true, name: true, rating: true },
        },
      },
    });
    if (!guard) {
      throw new NotFoundException(`Guard with ID ${id} not found`);
    }
    return guard;
  }

  async update(id: string, data: Prisma.GuardUpdateInput): Promise<Guard> {
    const guard = await this.prisma.guard.findUnique({ where: { id } });
    if (!guard) {
      throw new NotFoundException(`Guard with ID ${id} not found`);
    }
    return this.prisma.guard.update({
      where: { id },
      data,
    });
  }

  async getTiers(companyId: string) {
    return this.prisma.guardTier.findMany({
      where: { companyId },
      orderBy: { hourlyRate: 'asc' },
    });
  }
}
