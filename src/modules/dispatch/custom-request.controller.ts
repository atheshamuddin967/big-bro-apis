import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBody,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { DispatchService } from './dispatch.service';
import { WidenCustomRequestDto } from './dto/widen-custom-request.dto';

@ApiTags('dispatch')
@Controller('v1/custom-request')
export class CustomRequestController {
  constructor(private readonly dispatchService: DispatchService) {}

  @Post('widen')
  @HttpCode(202)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Widen a custom request to additional companies' })
  @ApiBody({ type: WidenCustomRequestDto })
  @ApiResponse({ status: 202, description: 'Dispatch re-attempt initiated' })
  widen(@CurrentUser() user: UserContext, @Body() dto: WidenCustomRequestDto) {
    return this.dispatchService.widenCustomRequest({
      actorUserId: user.id,
      bookingId: dto.bookingId,
    });
  }
}
