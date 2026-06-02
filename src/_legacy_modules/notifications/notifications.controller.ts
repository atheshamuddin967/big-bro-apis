import { Controller, Get, Post, Param, Query, UseGuards } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';

@Controller('v1/notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async findAll(
    @CurrentUser() user: UserContext,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('isRead') isRead?: boolean,
  ) {
    return this.notificationsService.findAll(user.userId, {
      skip,
      take,
      isRead,
    });
  }

  @Post(':id/read')
  async markAsRead(@Param('id') id: string) {
    return this.notificationsService.markAsRead(id);
  }

  @Post('read-all')
  async markAllAsRead(@CurrentUser() user: UserContext) {
    return this.notificationsService.markAllAsRead(user.userId);
  }

  @Get('unread-count')
  async getUnreadCount(@CurrentUser() user: UserContext) {
    const count = await this.notificationsService.getUnreadCount(user.userId);
    return { count };
  }
}
