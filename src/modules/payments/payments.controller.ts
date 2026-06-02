import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBody,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { MockPaymentEventDto } from './dto/mock-payment-event.dto';
import type { PaymentMethodDto } from './dto/payment-method.dto';
import { PaymentsService } from './payments.service';

@ApiTags('payments')
@Controller('v1/payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Public()
  @Get('methods')
  @ApiOperation({ summary: 'List saved payment methods for current user' })
  @ApiResponse({ status: 200, description: 'List of saved payment methods' })
  listMethods(@CurrentUser() user?: UserContext): Promise<PaymentMethodDto[]> {
    return this.paymentsService.listSavedMethods(
      user?.id ?? 'anonymous-dev-user',
    );
  }

  @Roles(UserRole.PLATFORM_ADMIN)
  @Post('mock/events')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Simulate a payment event (dev/admin only)' })
  @ApiBody({ type: MockPaymentEventDto })
  @ApiResponse({ status: 200, description: 'Event processed' })
  simulateEvent(@Body() dto: MockPaymentEventDto) {
    return this.paymentsService.reconcileMockEvent({
      paymentId: dto.paymentId,
      eventId: dto.eventId,
      type: dto.type,
      status: dto.status,
      amountMinor: dto.amountMinor,
      failureCode: dto.failureCode,
      failureMessage: dto.failureMessage,
    });
  }
}
