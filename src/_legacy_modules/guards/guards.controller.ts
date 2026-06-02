import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { GuardsService } from './guards.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';

@Controller('v1/guards')
export class GuardsController {
  constructor(private readonly guardsService: GuardsService) {}

  @Get()
  @Public()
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
  async findById(@Param('id') id: string) {
    return this.guardsService.findById(id);
  }

  @Get('tiers')
  @Public()
  async getTiers(@Query('companyId') companyId: string) {
    return this.guardsService.getTiers(companyId);
  }
}
