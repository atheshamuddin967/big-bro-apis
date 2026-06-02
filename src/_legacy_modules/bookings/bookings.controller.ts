import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { CreateBookingDto, UpdateBookingDto } from './dto/booking.dto';

@Controller('v1/bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  async create(
    @Body() createData: CreateBookingDto,
    @CurrentUser() user: UserContext,
  ) {
    // Calculate total amount (will be properly calculated based on company rates)
    const hourlyRate = 0;
    const subtotal = hourlyRate * (createData.durationHours || 1);
    const tax = subtotal * 0.1; // 10% tax
    const serviceFee = 100; // Fixed service fee
    const totalAmount = subtotal + tax + serviceFee;

    return this.bookingsService.create({
      serviceCategory: createData.serviceCategory,
      pickupLocation: createData.pickupLocation,
      dropoffLocation: createData.dropoffLocation,
      pickupLat: createData.pickupLat,
      pickupLng: createData.pickupLng,
      dropoffLat: createData.dropoffLat,
      dropoffLng: createData.dropoffLng,
      scheduledDate: new Date(createData.scheduledDate),
      scheduledTime: new Date(createData.scheduledTime),
      durationHours: createData.durationHours,
      guardCount: createData.guardCount,
      guardTier: createData.guardTierId
        ? { connect: { id: createData.guardTierId } }
        : undefined,
      vehicle: createData.vehicleId
        ? { connect: { id: createData.vehicleId } }
        : undefined,
      hourlyRate,
      subtotal,
      tax,
      serviceFee,
      totalAmount,
      user: { connect: { id: user.userId } },
      company: { connect: { id: createData.companyId } },
    });
  }

  @Get()
  async findAll(
    @CurrentUser() user: UserContext,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('status') status?: string,
  ) {
    return this.bookingsService.findAll({
      skip,
      take,
      userId: user.userId,
      status: status as any,
    });
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.bookingsService.findById(id);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateData: UpdateBookingDto,
  ) {
    return this.bookingsService.update(id, updateData);
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body('status') status: string,
  ) {
    return this.bookingsService.updateStatus(id, status as any);
  }

  @Post(':id/assign-guards')
  async assignGuards(
    @Param('id') id: string,
    @Body('guardIds') guardIds: string[],
  ) {
    return this.bookingsService.assignGuards(id, guardIds);
  }
}
