import {
  Controller,
  Get,
  Post,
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
  ApiBody,
} from '@nestjs/swagger';
import { ChatService } from './chat.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { SendMessageDto } from './dto/chat.dto';

@ApiTags('chat')
@Controller('v1/chat/messages')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get()
  @ApiOperation({ summary: 'Get messages (filtered)' })
  @ApiQuery({ name: 'bookingId', required: false, type: String })
  @ApiQuery({ name: 'senderId', required: false, type: String })
  @ApiQuery({ name: 'receiverId', required: false, type: String })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'List of messages' })
  async getMessages(
    @CurrentUser() user: UserContext,
    @Query('bookingId') bookingId?: string,
    @Query('senderId') senderId?: string,
    @Query('receiverId') receiverId?: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.chatService.getMessages({
      userId: user.userId,
      bookingId,
      senderId,
      receiverId,
      skip,
      take,
    });
  }

  @Post()
  @ApiOperation({ summary: 'Send message' })
  @ApiBody({ type: SendMessageDto })
  @ApiResponse({ status: 201, description: 'Message sent' })
  async sendMessage(
    @CurrentUser() user: UserContext,
    @Body() sendMessageDto: SendMessageDto,
  ) {
    return this.chatService.sendMessage({
      ...sendMessageDto,
      senderId: user.userId,
    });
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark message as read' })
  @ApiResponse({ status: 200, description: 'Message marked as read' })
  async markAsRead(@Param('id') id: string) {
    return this.chatService.markAsRead(id);
  }
}
