import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../users/prisma.service';
import { Prisma, Company } from '@prisma/client';

@Injectable()
export class CompaniesService {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.CompanyCreateInput): Promise<Company> {
    return this.prisma.company.create({ data });
  }

  async findAll(params: { skip?: number; take?: number }): Promise<Company[]> {
    const { skip, take } = params;
    return this.prisma.company.findMany({
      skip,
      take,
      include: {
        user: {
          select: { id: true, email: true, fullName: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string): Promise<Company | null> {
    const company = await this.prisma.company.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, email: true, fullName: true, phoneNumber: true },
        },
        guards: true,
        guardTiers: true,
        vehicles: true,
      },
    });
    if (!company) {
      throw new NotFoundException(`Company with ID ${id} not found`);
    }
    return company;
  }

  async update(id: string, data: Prisma.CompanyUpdateInput): Promise<Company> {
    const company = await this.prisma.company.findUnique({ where: { id } });
    if (!company) {
      throw new NotFoundException(`Company with ID ${id} not found`);
    }
    return this.prisma.company.update({
      where: { id },
      data,
    });
  }

  async addAdmin(companyId: string, userId: string): Promise<Company> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });
    if (!company) {
      throw new NotFoundException(`Company with ID ${companyId} not found`);
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { role: 'COMPANY_ADMIN' },
    });

    return this.prisma.company.update({
      where: { id: companyId },
      data: {
        userId,
      },
    });
  }

  async getGuards(companyId: string) {
    return this.prisma.guard.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
