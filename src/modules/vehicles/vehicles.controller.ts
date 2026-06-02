import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { Roles } from '../../common/decorators/roles.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { ListVehiclesQueryDto } from './dto/list-vehicles-query.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { VehiclesService } from './vehicles.service';

@ApiTags('vehicles')
@Controller('v1')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Get('companies/:companyId/vehicles')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List vehicles for a company (admin)' })
  @ApiParam({ name: 'companyId', type: 'string', format: 'uuid' })
  @ApiQuery({
    name: 'branchId',
    required: false,
    description: 'Filter by branch',
  })
  @ApiQuery({
    name: 'categoryCode',
    required: false,
    description: 'Filter by category',
  })
  @ApiQuery({
    name: 'isAvailable',
    required: false,
    description: 'Filter by availability',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of vehicles' })
  list(
    @CurrentUser() user: UserContext,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: ListVehiclesQueryDto,
  ) {
    return this.vehiclesService.list(
      { id: user.id, role: user.role },
      companyId,
      query,
    );
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Post('companies/:companyId/vehicles')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new vehicle (admin)' })
  @ApiParam({ name: 'companyId', type: 'string', format: 'uuid' })
  @ApiBody({ type: CreateVehicleDto })
  @ApiResponse({ status: 201, description: 'Vehicle created' })
  create(
    @CurrentUser() user: UserContext,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: CreateVehicleDto,
  ) {
    return this.vehiclesService.create(
      { id: user.id, role: user.role },
      companyId,
      dto,
    );
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Get('vehicles/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get vehicle by ID (admin)' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Vehicle details' })
  getById(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.vehiclesService.getById({ id: user.id, role: user.role }, id);
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Patch('vehicles/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a vehicle (admin)' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiBody({ type: UpdateVehicleDto })
  @ApiResponse({ status: 200, description: 'Vehicle updated' })
  update(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVehicleDto,
  ) {
    return this.vehiclesService.update(
      { id: user.id, role: user.role },
      id,
      dto,
    );
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Delete('vehicles/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove a vehicle (admin)' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Vehicle removed' })
  remove(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.vehiclesService.remove({ id: user.id, role: user.role }, id);
  }
}
