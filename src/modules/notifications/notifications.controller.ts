import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { PushTokenDto } from './dto/push-token.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('v1/notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List notifications for current user' })
  @ApiResponse({ status: 200, description: 'List of notifications' })
  list(@CurrentUser() user: UserContext) {
    return this.notifications.list(user.id);
  }

  @Post('push-token')
  @HttpCode(200)
  @ApiOperation({ summary: 'Register push notification token' })
  @ApiBody({ type: PushTokenDto })
  @ApiResponse({ status: 200, description: 'Push token registered' })
  registerPushToken(
    @CurrentUser() user: UserContext,
    @Body() dto: PushTokenDto,
  ) {
    return this.notifications.registerPushToken(user.id, dto.token);
  }

  @Delete('push-token')
  @HttpCode(200)
  @ApiOperation({ summary: 'Remove push notification token' })
  @ApiBody({ type: PushTokenDto })
  @ApiResponse({ status: 200, description: 'Push token removed' })
  removePushToken(@CurrentUser() user: UserContext, @Body() dto: PushTokenDto) {
    return this.notifications.removePushToken(user.id, dto.token);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Notification marked read' })
  markRead(@CurrentUser() user: UserContext, @Param('id') id: string) {
    return this.notifications.markRead(user.id, id);
  }
}
