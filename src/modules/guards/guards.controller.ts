import {
  Controller,
  Get,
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
import { GuardsService } from './guards.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('guards')
@Controller('v1/guards')
export class GuardsController {
  constructor(private readonly guardsService: GuardsService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'List available guards' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'companyId', required: false, type: String })
  @ApiQuery({ name: 'isAvailable', required: false, type: Boolean })
  @ApiResponse({ status: 200, description: 'List of guards' })
  async findAll(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('companyId') companyId?: string,
    @Query('isAvailable') isAvailable?: boolean,
  ) {
    return this.guardsService.findAll({ skip, take, companyId, isAvailable });
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Get guard profile' })
  @ApiResponse({ status: 200, description: 'Guard profile' })
  @ApiResponse({ status: 404, description: 'Guard not found' })
  async findById(@Param('id') id: string) {
    return this.guardsService.findById(id);
  }

  @Get('tiers')
  @Public()
  @ApiOperation({ summary: 'List available guard tiers' })
  @ApiQuery({ name: 'companyId', required: true, type: String })
  @ApiResponse({ status: 200, description: 'List of guard tiers' })
  async getTiers(@Query('companyId') companyId: string) {
    return this.guardsService.getTiers(companyId);
  }
}
