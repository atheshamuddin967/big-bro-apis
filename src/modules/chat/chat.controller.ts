import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';

@ApiTags('chat')
@Controller('v1/chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Get('bookings/:bookingId/messages')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get paginated chat messages for a booking' })
  @ApiParam({ name: 'bookingId', type: 'string', format: 'uuid' })
  @ApiQuery({
    name: 'before',
    required: false,
    description: 'Cursor - message ID to fetch messages before',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Max messages to return (default 30)',
    type: Number,
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated messages with hasMore flag',
  })
  history(
    @CurrentUser() user: UserContext,
    @Param('bookingId') bookingId: string,
    @Query('before') before?: string,
    @Query('limit') limit?: string,
    @Query('take') take?: string,
  ) {
    return this.chat.history({ id: user.id, role: user.role }, bookingId, {
      before,
      limit: Number(limit ?? take) || 30,
    });
  }

  @Post('bookings/:bookingId/messages')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send a chat message in a booking' })
  @ApiParam({ name: 'bookingId', type: 'string', format: 'uuid' })
  @ApiBody({ type: SendMessageDto })
  @ApiResponse({ status: 201, description: 'Message sent via realtime' })
  send(
    @CurrentUser() user: UserContext,
    @Param('bookingId') bookingId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.chat.send(
      { id: user.id, role: user.role },
      bookingId,
      dto.content,
    );
  }
}
