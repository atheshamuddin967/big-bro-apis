import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../users/prisma.service';
import { TransactionType } from '@prisma/client';

@Injectable()
export class WalletService {
  constructor(private prisma: PrismaService) {}

  async getBalance(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { walletBalance: true },
    });
    return user;
  }

  async getTransactions(
    userId: string,
    params: { skip?: number; take?: number; type?: TransactionType },
  ) {
    const { skip, take, type } = params;
    return this.prisma.walletTransaction.findMany({
      skip,
      take,
      where: {
        userId,
        type,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deposit(userId: string, amount: number, description?: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        walletBalance: { increment: amount },
      },
    });

    return this.prisma.walletTransaction.create({
      data: {
        userId,
        amount,
        type: 'DEPOSIT',
        description: description || 'Wallet deposit',
      },
    });
  }

  async getPaymentMethods(userId: string) {
    return this.prisma.paymentMethod.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async addPaymentMethod(
    userId: string,
    data: {
      type: string;
      last4: string;
      brand?: string;
      token: string;
      expiry?: string;
    },
  ) {
    return this.prisma.paymentMethod.create({
      data: {
        userId,
        ...data,
      },
    });
  }

  async removePaymentMethod(userId: string, paymentMethodId: string) {
    const paymentMethod = await this.prisma.paymentMethod.findFirst({
      where: {
        id: paymentMethodId,
        userId,
      },
    });

    if (!paymentMethod) {
      throw new NotFoundException('Payment method not found');
    }

    await this.prisma.paymentMethod.delete({
      where: { id: paymentMethodId },
    });

    return { message: 'Payment method deleted successfully' };
  }
}
