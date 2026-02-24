import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional } from 'class-validator';

export class DepositDto {
  @ApiProperty({
    description: 'Amount to deposit in wallet',
    example: 5000,
    minimum: 100,
  })
  @IsNumber()
  amount: number;

  @ApiPropertyOptional({
    description: 'Description for the deposit transaction',
    example: 'Wallet top-up for booking payment',
  })
  @IsOptional()
  @IsString()
  description?: string;
}

export class AddPaymentMethodDto {
  @ApiProperty({
    description: 'Payment method type',
    example: 'card',
    enum: ['card', 'bank_account', 'jazzcash', 'easypaisa'],
  })
  @IsString()
  type: string;

  @ApiProperty({
    description: 'Last 4 digits of the card/account',
    example: '1234',
  })
  @IsString()
  last4: string;

  @ApiPropertyOptional({
    description: 'Card brand (Visa, Mastercard, etc.)',
    example: 'Visa',
    enum: ['Visa', 'Mastercard', 'UnionPay'],
  })
  @IsOptional()
  @IsString()
  brand?: string;

  @ApiProperty({
    description: 'Payment method token from payment processor',
    example: 'tok_visa_1234567890',
  })
  @IsString()
  token: string;

  @ApiPropertyOptional({
    description: 'Card expiry date',
    example: '12/25',
  })
  @IsOptional()
  @IsString()
  expiry?: string;
}
