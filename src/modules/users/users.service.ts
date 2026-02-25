import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { Prisma, User } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async findOrCreateByEmail(
    email: string,
    userData: Partial<User>,
  ): Promise<User> {
    // First try to find existing user
    let user = await this.findByEmail(email);

    // If not found, create new user
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          fullName: userData.fullName || email.split('@')[0],
          role: userData.role || 'USER',
          // Use provided password or generate a random one (managed by Supabase)
          password:
            userData.password ||
            `SUPABASE_${Date.now()}_${Math.random().toString(36).substring(7)}`,
        },
      });
    }

    return user;
  }

  async createFromSupabase(data: {
    id: string;
    email: string;
    fullName: string;
  }): Promise<User> {
    return this.prisma.user.create({
      data: {
        id: data.id,
        email: data.email,
        fullName: data.fullName,
        password: `SUPABASE_${Date.now()}`,
        role: 'USER',
      },
    });
  }

  async findAll(params: {
    skip?: number;
    take?: number;
    role?: string;
  }): Promise<User[]> {
    const { skip, take, role } = params;
    return this.prisma.user.findMany({
      skip,
      take,
      where: role ? { role: role as any } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return this.prisma.user.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    await this.prisma.user.delete({ where: { id } });
    return { message: 'User deleted successfully' };
  }

  async updateRole(
    id: string,
    role: 'USER' | 'COMPANY_ADMIN' | 'ADMIN',
  ): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return this.prisma.user.update({
      where: { id },
      data: { role },
    });
  }
}
