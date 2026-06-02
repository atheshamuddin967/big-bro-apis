import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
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
import { FireSosDto } from './dto/fire-sos.dto';
import { UpdateEmergencyContactsDto } from './dto/update-emergency-contacts.dto';
import { SosService } from './sos.service';

@ApiTags('sos')
@Controller()
export class SosController {
  constructor(private readonly sos: SosService) {}

  @Post('v1/sos')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Trigger SOS alert for a booking' })
  @ApiBody({ type: FireSosDto })
  @ApiResponse({ status: 201, description: 'SOS alert fired' })
  fire(@CurrentUser() user: UserContext, @Body() dto: FireSosDto) {
    return this.sos.fire({ id: user.id, role: user.role }, dto);
  }

  @Roles(UserRole.USER)
  @Get('v1/me/emergency-contacts')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get emergency contacts for current user' })
  @ApiResponse({
    status: 200,
    description: 'List of emergency contact phone numbers',
  })
  getContacts(@CurrentUser() user: UserContext) {
    return this.sos.getEmergencyContacts(user.id);
  }

  @Roles(UserRole.USER)
  @Patch('v1/me/emergency-contacts')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update emergency contacts' })
  @ApiBody({ type: UpdateEmergencyContactsDto })
  @ApiResponse({ status: 200, description: 'Emergency contacts updated' })
  updateContacts(
    @CurrentUser() user: UserContext,
    @Body() dto: UpdateEmergencyContactsDto,
  ) {
    return this.sos.updateEmergencyContacts(user.id, dto.contacts);
  }

  @Roles(UserRole.PLATFORM_ADMIN)
  @Get('v1/platform-admin/sos')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List SOS alerts (admin)' })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Filter by status (open/acknowledged)',
  })
  @ApiResponse({ status: 200, description: 'List of SOS alerts' })
  list(@Query('status') status?: string) {
    return this.sos.listForPlatform(
      status === 'acknowledged' ? 'acknowledged' : 'open',
    );
  }

  @Roles(UserRole.PLATFORM_ADMIN)
  @Post('v1/platform-admin/sos/:id/ack')
  @HttpCode(200)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Acknowledge an SOS alert (admin)' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Alert acknowledged' })
  acknowledge(@CurrentUser() user: UserContext, @Param('id') id: string) {
    return this.sos.acknowledge(id, user.id);
  }
}
