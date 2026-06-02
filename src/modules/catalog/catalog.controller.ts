import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { CatalogService } from './catalog.service';
import { ListCatalogVehiclesQueryDto } from './dto/list-catalog-vehicles-query.dto';

@ApiTags('catalog')
@Public()
@Controller('v1/catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('vehicles')
  @ApiOperation({
    summary: 'List available vehicle categories with pagination',
  })
  @ApiQuery({
    name: 'q',
    required: false,
    description: 'Search query for vehicle make/model',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    description: 'Filter by vehicle category',
    enumName: 'VehicleCategoryCode',
  })
  @ApiQuery({
    name: 'region',
    required: false,
    description: 'Filter by region code',
  })
  @ApiQuery({
    name: 'take',
    required: false,
    description: 'Number of results per page (max 50)',
    type: Number,
  })
  @ApiQuery({
    name: 'skip',
    required: false,
    description: 'Number of results to skip',
    type: Number,
  })
  @ApiResponse({ status: 200, description: 'Paginated list of vehicles' })
  listVehicles(@Query() query: ListCatalogVehiclesQueryDto) {
    return this.catalogService.listVehicles(query);
  }

  @Get('security-methods')
  @ApiOperation({ summary: 'List available security/mission types' })
  @ApiResponse({ status: 200, description: 'List of security method options' })
  listSecurityMethods() {
    return this.catalogService.listSecurityMethods();
  }

  @Get('escort-personnel')
  @ApiOperation({ summary: 'List guard tier options available for booking' })
  @ApiResponse({ status: 200, description: 'List of escort personnel options' })
  listEscortPersonnel() {
    return this.catalogService.listEscortPersonnel();
  }
}
