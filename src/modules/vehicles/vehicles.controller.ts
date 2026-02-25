import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { VehiclesService } from './vehicles.service';
import {
  CreateVehicleDto,
  UpdateVehicleDto,
  QueryVehiclesDto,
} from './dto/vehicle.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { User } from '@prisma/client';

@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  /**
   * POST /v1/vehicles
   * Create a new vehicle (Company Admin only)
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.COMPANY_ADMIN)
  async createVehicle(
    @CurrentUser() user: User,
    @Body() dto: CreateVehicleDto,
  ) {
    return this.vehiclesService.create(user.id, dto);
  }

  /**
   * GET /v1/vehicles
   * Get all vehicles (optionally filter by company)
   */
  @Get()
  @UseGuards(JwtAuthGuard)
  async getAllVehicles(@Query() query: QueryVehiclesDto) {
    return this.vehiclesService.findAll(query.companyId);
  }

  /**
   * GET /v1/vehicles/:id
   * Get a single vehicle by ID
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async getVehicleById(@Param('id') id: string) {
    return this.vehiclesService.findOne(id);
  }

  /**
   * PATCH /v1/vehicles/:id
   * Update a vehicle (Company Admin only)
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.COMPANY_ADMIN)
  async updateVehicle(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Body() dto: UpdateVehicleDto,
  ) {
    return this.vehiclesService.update(id, user.id, dto);
  }

  /**
   * DELETE /v1/vehicles/:id
   * Delete a vehicle (Company Admin only)
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.COMPANY_ADMIN)
  async deleteVehicle(@Param('id') id: string, @CurrentUser() user: User) {
    return this.vehiclesService.remove(id, user.id);
  }
}
