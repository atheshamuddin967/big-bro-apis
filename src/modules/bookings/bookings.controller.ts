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
} from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';

@ApiTags('bookings')
@Controller('v1/bookings')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @ApiOperation({ summary: 'Create booking request' })
  @ApiResponse({ status: 201, description: 'Booking created' })
  async create(@Body() createData: any, @CurrentUser() user: UserContext) {
    return this.bookingsService.create({
      ...createData,
      user: { connect: { id: user.userId } },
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
  @ApiResponse({ status: 200, description: 'Booking updated' })
  async update(@Param('id') id: string, @Body() updateData: any) {
    return this.bookingsService.update(id, updateData);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update booking status' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  async updateStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.bookingsService.updateStatus(id, status as any);
  }

  @Post(':id/assign-guards')
  @ApiOperation({ summary: 'Assign guards to booking' })
  @ApiResponse({ status: 200, description: 'Guards assigned' })
  async assignGuards(
    @Param('id') id: string,
    @Body('guardIds') guardIds: string[],
  ) {
    return this.bookingsService.assignGuards(id, guardIds);
  }
}
