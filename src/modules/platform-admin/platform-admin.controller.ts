import {
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  ParseUUIDPipe,
  Post,
  Body,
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
import { GuardStatus, UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { UpdateSurgeConfigDto } from '../pricing/dto/update-surge-config.dto';
import { PlatformAdminService } from './platform-admin.service';

@ApiTags('platform-admin')
@ApiBearerAuth()
@Roles(UserRole.PLATFORM_ADMIN)
@Controller('v1/platform-admin')
export class PlatformAdminController {
  constructor(private readonly platformAdminService: PlatformAdminService) {}

  @Get('companies')
  @ApiOperation({ summary: 'List all registered companies' })
  @ApiResponse({ status: 200, description: 'List of companies' })
  listCompanies() {
    return this.platformAdminService.listCompanies();
  }

  @Get('guards')
  @ApiOperation({ summary: 'List all guards across all companies' })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Filter by guard status',
  })
  @ApiResponse({ status: 200, description: 'List of guards' })
  listGuards(@Query('status') status?: string) {
    const guardStatus =
      status && Object.values(GuardStatus).includes(status as GuardStatus)
        ? (status as GuardStatus)
        : undefined;
    return this.platformAdminService.listGuards(guardStatus);
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'List platform audit logs' })
  @ApiResponse({ status: 200, description: 'List of audit log entries' })
  listAuditLogs() {
    return this.platformAdminService.listAuditLogs();
  }

  @Patch('config/surge')
  @ApiOperation({ summary: 'Update surge pricing configuration' })
  @ApiBody({ type: UpdateSurgeConfigDto })
  @ApiResponse({ status: 200, description: 'Surge config updated' })
  updateSurgeConfig(
    @Body() dto: UpdateSurgeConfigDto,
    @CurrentUser() user: UserContext,
  ) {
    return this.platformAdminService.updateSurgeConfig(dto, user.id);
  }

  @Post('companies/:id/activate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Activate a company' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Company activated' })
  activateCompany(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: UserContext,
  ) {
    return this.platformAdminService.activateCompany(id, user.id);
  }

  @Post('companies/:id/suspend')
  @HttpCode(200)
  @ApiOperation({ summary: 'Suspend a company' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Company suspended' })
  suspendCompany(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: UserContext,
  ) {
    return this.platformAdminService.suspendCompany(id, user.id);
  }

  @Post('guards/:id/verify')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify a guard across companies' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Guard verified' })
  verifyGuard(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: UserContext,
  ) {
    return this.platformAdminService.verifyGuard(id, user.id);
  }
}
