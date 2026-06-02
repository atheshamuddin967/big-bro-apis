import { Injectable, NotFoundException } from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { UpdateMeDto } from './dto/update-me.dto';

@Injectable()
export class MeService {
  constructor(private readonly prisma: PrismaService) {}

  async updateProfile(userId: string, dto: UpdateMeDto) {
    if (!dto.fullName && !dto.photoUrl) {
      return this.getProfile(userId);
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName ? { fullName: dto.fullName } : {}),
        ...(dto.photoUrl ? { photoUrl: dto.photoUrl } : {}),
      },
    });
    return this.getProfile(userId);
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        phone: true,
        fullName: true,
        photoUrl: true,
        role: true,
        avgRating: true,
        emergencyContacts: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const [total, completed, active] = await Promise.all([
      this.prisma.booking.count({ where: { userId } }),
      this.prisma.booking.count({
        where: { userId, status: BookingStatus.COMPLETED },
      }),
      this.prisma.booking.count({
        where: {
          userId,
          status: {
            in: [
              BookingStatus.REQUESTED,
              BookingStatus.DISPATCHING,
              BookingStatus.ACCEPTED,
              BookingStatus.VEHICLE_ASSIGNED,
              BookingStatus.ON_WAY,
              BookingStatus.IN_PROGRESS,
            ],
          },
        },
      }),
    ]);

    return {
      ...user,
      stats: { total, completed, active },
    };
  }
}
