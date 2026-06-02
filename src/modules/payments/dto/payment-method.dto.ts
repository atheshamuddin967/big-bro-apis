export interface PaymentMethodDto {
  id: string;
  label: string;
  brand: string;
  last4: string;
  isDefault: boolean;
}
