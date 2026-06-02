import { Body, Controller, Get, Patch } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBody,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { MeService } from './me.service';
import { UpdateMeDto } from './dto/update-me.dto';

@ApiTags('me')
@ApiBearerAuth()
@Controller('v1/me')
export class MeController {
  constructor(private readonly meService: MeService) {}

  @Get()
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'Current user profile with stats' })
  getProfile(@CurrentUser() user: UserContext) {
    return this.meService.getProfile(user.userId);
  }

  @Patch()
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiBody({ type: UpdateMeDto })
  @ApiResponse({ status: 200, description: 'Updated user profile' })
  updateProfile(@CurrentUser() user: UserContext, @Body() dto: UpdateMeDto) {
    return this.meService.updateProfile(user.userId, dto);
  }
}
