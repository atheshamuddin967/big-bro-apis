export class DepositDto {
  amount: number;
  description?: string;
}

export class AddPaymentMethodDto {
  type: string;
  last4: string;
  brand?: string;
  token: string;
  expiry?: string;
}
