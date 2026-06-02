import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ServiceType } from '@prisma/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { QuoteBookingRequestDto } from './quote-booking-request.dto';

export class CreateBookingDto extends QuoteBookingRequestDto {
  @ApiProperty({
    description: 'Payment method token from saved payment methods',
    example: 'pm_abc123def456',
  })
  @IsString()
  @Length(1, 120)
  paymentMethodToken!: string;

  @ApiPropertyOptional({
    description: 'Service type',
    enum: ServiceType,
    example: 'ESCORT',
  })
  @IsOptional()
  @IsEnum(ServiceType)
  serviceType?: ServiceType;

  @ApiPropertyOptional({
    description: 'Idempotency key to prevent duplicate bookings',
    example: 'mobile:1717200000000:a1b2c3',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}
