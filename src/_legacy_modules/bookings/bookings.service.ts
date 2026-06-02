import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../users/prisma.service';
import { Prisma, BookingStatus } from '@prisma/client';

@Injectable()
export class BookingsService {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.BookingCreateInput): Promise<any> {
    return this.prisma.booking.create({ data });
  }

  async findAll(params: {
    skip?: number;
    take?: number;
    userId?: string;
    companyId?: string;
    status?: BookingStatus;
  }): Promise<any[]> {
    const { skip, take, userId, companyId, status } = params;
    return this.prisma.booking.findMany({
      skip,
      take,
      where: {
        userId,
        companyId,
        status,
      },
      include: {
        user: {
          select: { id: true, fullName: true, email: true },
        },
        company: {
          select: { id: true, name: true },
        },
        assignedGuards: {
          include: {
            guard: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string): Promise<any> {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, fullName: true, email: true, phoneNumber: true },
        },
        company: true,
        guardTier: true,
        vehicle: true,
        assignedGuards: {
          include: {
            guard: true,
          },
        },
        payment: true,
        review: true,
        messages: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!booking) {
      throw new NotFoundException(`Booking with ID ${id} not found`);
    }
    return booking;
  }

  async update(id: string, data: Prisma.BookingUpdateInput): Promise<any> {
    const booking = await this.prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      throw new NotFoundException(`Booking with ID ${id} not found`);
    }
    return this.prisma.booking.update({
      where: { id },
      data,
    });
  }

  async updateStatus(id: string, status: BookingStatus): Promise<any> {
    const booking = await this.prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      throw new NotFoundException(`Booking with ID ${id} not found`);
    }
    return this.prisma.booking.update({
      where: { id },
      data: { status },
    });
  }

  async assignGuards(bookingId: string, guardIds: string[]): Promise<any> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });
    if (!booking) {
      throw new NotFoundException(`Booking with ID ${bookingId} not found`);
    }

    const guardAssignments = guardIds.map((guardId) => ({
      bookingId,
      guardId,
    }));

    await this.prisma.bookingGuard.createMany({
      data: guardAssignments,
    });

    return this.findById(bookingId);
  }
}
