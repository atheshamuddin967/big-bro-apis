import { IsString, IsNumber, IsOptional } from 'class-validator';

export class DepositDto {
  @IsNumber()
  amount: number;

  @IsOptional()
  @IsString()
  description?: string;
}

export class AddPaymentMethodDto {
  @IsString()
  type: string;

  @IsString()
  last4: string;

  @IsOptional()
  @IsString()
  brand?: string;

  @IsString()
  token: string;

  @IsOptional()
  @IsString()
  expiry?: string;
}
