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
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { CreateBookingDto, UpdateBookingDto } from './dto/booking.dto';

@ApiTags('bookings')
@Controller('v1/bookings')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @ApiOperation({ summary: 'Create booking request' })
  @ApiBody({ type: CreateBookingDto })
  @ApiResponse({ status: 201, description: 'Booking created' })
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
  @ApiOperation({ summary: 'List bookings (filtered)' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiResponse({ status: 200, description: 'List of bookings' })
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
  @ApiOperation({ summary: 'Get booking details' })
  @ApiResponse({ status: 200, description: 'Booking details' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  async findById(@Param('id') id: string) {
    return this.bookingsService.findById(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update booking' })
  @ApiBody({ type: UpdateBookingDto })
  @ApiResponse({ status: 200, description: 'Booking updated' })
  async update(@Param('id') id: string, @Body() updateData: UpdateBookingDto) {
    return this.bookingsService.update(id, updateData);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update booking status' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: [
            'PENDING',
            'CONFIRMED',
            'IN_PROGRESS',
            'COMPLETED',
            'CANCELLED',
          ],
          description: 'New booking status',
        },
      },
      required: ['status'],
    },
  })
  @ApiResponse({ status: 200, description: 'Status updated' })
  async updateStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.bookingsService.updateStatus(id, status as any);
  }

  @Post(':id/assign-guards')
  @ApiOperation({ summary: 'Assign guards to booking' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        guardIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Array of guard IDs to assign',
        },
      },
      required: ['guardIds'],
    },
  })
  @ApiResponse({ status: 200, description: 'Guards assigned' })
  async assignGuards(
    @Param('id') id: string,
    @Body('guardIds') guardIds: string[],
  ) {
    return this.bookingsService.assignGuards(id, guardIds);
  }
}
