import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { AcceptOfferDto } from './dto/accept-offer.dto';
import { DispatchService } from './dispatch.service';

@ApiTags('dispatch')
@Controller('v1/dispatch')
export class DispatchController {
  constructor(private readonly dispatchService: DispatchService) {}

  @Roles(UserRole.GUARD)
  @Post('offers/:id/accept')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Accept a dispatch offer (guard)' })
  @ApiParam({
    name: 'id',
    type: 'string',
    format: 'uuid',
    description: 'Dispatch offer ID',
  })
  @ApiBody({ type: AcceptOfferDto })
  @ApiResponse({ status: 200, description: 'Offer accepted, booking assigned' })
  @ApiResponse({
    status: 409,
    description: 'Offer already accepted or expired',
  })
  acceptOffer(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AcceptOfferDto,
  ) {
    return this.dispatchService.acceptOffer({
      actorUserId: user.id,
      offerId: id,
      vehicleId: dto.vehicleId,
    });
  }

  @Roles(UserRole.GUARD)
  @Post('offers/:id/decline')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Decline a dispatch offer (guard)' })
  @ApiParam({
    name: 'id',
    type: 'string',
    format: 'uuid',
    description: 'Dispatch offer ID',
  })
  @ApiResponse({ status: 200, description: 'Offer declined' })
  declineOffer(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.dispatchService.declineOffer({
      actorUserId: user.id,
      offerId: id,
    });
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Get('attempts/:id/offer-counts')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get offer response counts for a dispatch attempt (admin)',
  })
  @ApiParam({
    name: 'id',
    type: 'string',
    format: 'uuid',
    description: 'Dispatch attempt ID',
  })
  @ApiResponse({ status: 200, description: 'Accepted/declined/pending counts' })
  getOfferCounts(@Param('id', ParseUUIDPipe) id: string) {
    return this.dispatchService.getOfferResponseCounts(id);
  }
}
