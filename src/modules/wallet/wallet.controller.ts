import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Body,
  Query,
  Param,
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
import { WalletService } from './wallet.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { DepositDto, AddPaymentMethodDto } from './dto/wallet.dto';

@ApiTags('wallet')
@Controller('v1/wallet')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('balance')
  @ApiOperation({ summary: 'Get current wallet balance' })
  @ApiResponse({ status: 200, description: 'Wallet balance' })
  async getBalance(@CurrentUser() user: UserContext) {
    return this.walletService.getBalance(user.userId);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'List wallet transactions' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'type', required: false, type: String })
  @ApiResponse({ status: 200, description: 'List of transactions' })
  async getTransactions(
    @CurrentUser() user: UserContext,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('type') type?: string,
  ) {
    return this.walletService.getTransactions(user.userId, {
      skip,
      take,
      type: type as any,
    });
  }

  @Post('deposit')
  @ApiOperation({ summary: 'Add funds to wallet' })
  @ApiBody({ type: DepositDto })
  @ApiResponse({ status: 201, description: 'Deposit successful' })
  async deposit(
    @CurrentUser() user: UserContext,
    @Body() depositDto: DepositDto,
  ) {
    return this.walletService.deposit(
      user.userId,
      depositDto.amount,
      depositDto.description,
    );
  }

  @Get('payment-methods')
  @ApiOperation({ summary: 'List saved payment methods' })
  @ApiResponse({ status: 200, description: 'List of payment methods' })
  async getPaymentMethods(@CurrentUser() user: UserContext) {
    return this.walletService.getPaymentMethods(user.userId);
  }

  @Post('payment-methods')
  @ApiOperation({ summary: 'Add new payment method' })
  @ApiBody({ type: AddPaymentMethodDto })
  @ApiResponse({ status: 201, description: 'Payment method added' })
  async addPaymentMethod(
    @CurrentUser() user: UserContext,
    @Body() addPaymentMethodDto: AddPaymentMethodDto,
  ) {
    return this.walletService.addPaymentMethod(
      user.userId,
      addPaymentMethodDto,
    );
  }

  @Delete('payment-methods/:id')
  @ApiOperation({ summary: 'Delete payment method' })
  @ApiResponse({ status: 200, description: 'Payment method deleted' })
  @ApiResponse({ status: 404, description: 'Payment method not found' })
  async deletePaymentMethod(
    @CurrentUser() user: UserContext,
    @Param('id') id: string,
  ) {
    return this.walletService.removePaymentMethod(user.userId, id);
  }
}
