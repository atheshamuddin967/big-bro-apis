import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { RegionsService } from './regions.service';

@ApiTags('regions')
@Public()
@Controller('v1/regions')
export class RegionsController {
  constructor(private readonly regionsService: RegionsService) {}

  @Get()
  @Header('Cache-Control', 'public, max-age=86400')
  @ApiOperation({ summary: 'List all supported regions' })
  @ApiResponse({ status: 200, description: 'List of regions with metadata' })
  list() {
    return this.regionsService.list();
  }
}
