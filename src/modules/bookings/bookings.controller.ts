import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { BookingsService } from './bookings.service';
import { AssignVehicleDto } from './dto/assign-vehicle.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { ExtendBookingDto } from './dto/extend-booking.dto';
import { QuoteBookingRequestDto } from './dto/quote-booking-request.dto';
import { RespondExtensionDto } from './dto/respond-extension.dto';
import { TransitionBookingDto } from './dto/transition-booking.dto';

@ApiTags('bookings')
@Controller('v1/bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Public()
  @Post('quote')
  @ApiOperation({ summary: 'Get a price quote for a booking' })
  @ApiBody({ type: QuoteBookingRequestDto })
  @ApiResponse({ status: 200, description: 'Price quote with breakdown' })
  quote(
    @Body() dto: QuoteBookingRequestDto,
    @CurrentUser() user?: UserContext,
  ) {
    return this.bookingsService.quote(
      dto,
      user ? { id: user.id, role: user.role } : undefined,
    );
  }

  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new booking' })
  @ApiBody({ type: CreateBookingDto })
  @ApiResponse({
    status: 201,
    description: 'Booking created with payment auth',
  })
  create(@Body() dto: CreateBookingDto, @CurrentUser() user: UserContext) {
    return this.bookingsService.create({ id: user.id }, dto);
  }

  @Get()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List bookings for current user' })
  @ApiQuery({
    name: 'scope',
    required: false,
    enum: ['active', 'history', 'all'],
    description: 'Filter by scope',
  })
  @ApiResponse({ status: 200, description: 'List of bookings' })
  list(
    @CurrentUser() user: UserContext,
    @Query('scope') scope?: 'active' | 'history' | 'all',
  ) {
    return this.bookingsService.listForUser(
      { id: user.id, role: user.role },
      scope ?? 'all',
    );
  }

  @Get(':id/active-snapshot')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get live snapshot of an active booking' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Active booking snapshot with assignment, location, chat',
  })
  activeSnapshot(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.bookingsService.activeSnapshot(
      { id: user.id, role: user.role },
      id,
    );
  }

  @Post(':id/transition')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Transition booking to a new status' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiBody({ type: TransitionBookingDto })
  @ApiResponse({ status: 200, description: 'Booking status updated' })
  @ApiResponse({
    status: 409,
    description: 'Transition not allowed from current state',
  })
  transition(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransitionBookingDto,
  ) {
    return this.bookingsService.transition(
      { id: user.id, role: user.role },
      id,
      dto.to,
    );
  }

  @Post(':id/cancel-fee-preview')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Preview cancellation fee before cancelling' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Cancellation fee details' })
  cancelFeePreview(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.bookingsService.cancelFeePreview(
      { id: user.id, role: user.role },
      id,
    );
  }

  @Post(':id/extend')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Request to extend an active booking' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiBody({ type: ExtendBookingDto })
  @ApiResponse({
    status: 200,
    description: 'Extension requested, pending guard approval',
  })
  extend(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ExtendBookingDto,
  ) {
    return this.bookingsService.extend(
      { id: user.id, role: user.role },
      id,
      dto,
    );
  }

  @Post(':id/extend/respond')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Respond to a pending extension request (guard)' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiBody({ type: RespondExtensionDto })
  @ApiResponse({ status: 200, description: 'Extension response recorded' })
  respondToExtension(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RespondExtensionDto,
  ) {
    return this.bookingsService.respondToExtension(
      { id: user.id, role: user.role },
      id,
      dto,
    );
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Post(':id/assign-vehicle')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Assign a vehicle to a booking (admin only)' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiBody({ type: AssignVehicleDto })
  @ApiResponse({ status: 200, description: 'Vehicle assigned' })
  assignVehicle(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignVehicleDto,
  ) {
    return this.bookingsService.assignVehicle(
      { id: user.id, role: user.role },
      id,
      dto,
    );
  }
}
