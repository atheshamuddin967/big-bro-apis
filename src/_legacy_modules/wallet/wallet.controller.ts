import { Controller, Get, Post, Delete, Patch, Body, Query, Param, UseGuards } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { DepositDto, AddPaymentMethodDto } from './dto/wallet.dto';

@Controller('v1/wallet')
@UseGuards(JwtAuthGuard)
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('balance')
  async getBalance(@CurrentUser() user: UserContext) {
    return this.walletService.getBalance(user.userId);
  }

  @Get('transactions')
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
  async getPaymentMethods(@CurrentUser() user: UserContext) {
    return this.walletService.getPaymentMethods(user.userId);
  }

  @Post('payment-methods')
  async addPaymentMethod(
    @CurrentUser() user: UserContext,
    @Body() addPaymentMethodDto: AddPaymentMethodDto,
  ) {
    return this.walletService.addPaymentMethod(user.userId, addPaymentMethodDto);
  }

  @Delete('payment-methods/:id')
  async deletePaymentMethod(
    @CurrentUser() user: UserContext,
    @Param('id') id: string,
  ) {
    return this.walletService.removePaymentMethod(user.userId, id);
  }
}
