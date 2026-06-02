import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentStatus } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

export const MOCK_EVENT_TYPES = [
  'AUTH_RESOLVED',
  'CAPTURE_RESOLVED',
  'VOID_RESOLVED',
  'REFUND_RESOLVED',
] as const;

export type MockEventTypeDto = (typeof MOCK_EVENT_TYPES)[number];

export class MockPaymentEventDto {
  @ApiProperty({
    description: 'Payment ID from the payment provider',
    example: 'pi_abc123def456',
  })
  @IsString()
  @Length(1, 64)
  paymentId!: string;

  @ApiProperty({
    description: 'Event ID from the payment provider',
    example: 'evt_xyz789',
  })
  @IsString()
  @Length(1, 120)
  eventId!: string;

  @ApiProperty({
    description: 'Event type',
    enum: MOCK_EVENT_TYPES,
    example: 'AUTH_RESOLVED',
  })
  @IsEnum(MOCK_EVENT_TYPES)
  type!: MockEventTypeDto;

  @ApiProperty({
    description: 'New payment status',
    enum: PaymentStatus,
    example: 'AUTHORIZED',
  })
  @IsEnum(PaymentStatus)
  status!: PaymentStatus;

  @ApiPropertyOptional({ description: 'Amount in minor units', example: 50000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  amountMinor?: number;

  @ApiPropertyOptional({
    description: 'Failure code if declined',
    example: 'insufficient_funds',
  })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  failureCode?: string;

  @ApiPropertyOptional({
    description: 'Failure message',
    example: 'Card declined: insufficient funds',
  })
  @IsOptional()
  @IsString()
  @Length(1, 500)
  failureMessage?: string;
}
