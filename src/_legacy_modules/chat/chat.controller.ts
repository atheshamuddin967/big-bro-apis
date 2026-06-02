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
import { ChatService } from './chat.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { SendMessageDto } from './dto/chat.dto';

@Controller('v1/chat/messages')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get()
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
  async markAsRead(@Param('id') id: string) {
    return this.chatService.markAsRead(id);
  }
}
