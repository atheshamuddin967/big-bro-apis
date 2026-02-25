import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNumber,
  IsOptional,
  IsDateString,
  IsEnum,
} from 'class-validator';
import { ServiceCategory } from '@prisma/client';

export class CreateBookingDto {
  @ApiProperty({
    description: 'Service category',
    example: 'HOME_SECURITY',
    enum: ServiceCategory,
  })
  @IsEnum(ServiceCategory)
  serviceCategory: ServiceCategory;

  @ApiProperty({
    description: 'Pickup location address',
    example: '123 Main Street, Lahore, Pakistan',
  })
  @IsString()
  pickupLocation: string;

  @ApiPropertyOptional({
    description: 'Dropoff location address (if applicable)',
    example: '456 Oak Avenue, Islamabad, Pakistan',
  })
  @IsOptional()
  @IsString()
  dropoffLocation?: string;

  @ApiPropertyOptional({
    description: 'Pickup location latitude',
    example: 31.5204,
  })
  @IsOptional()
  @IsNumber()
  pickupLat?: number;

  @ApiPropertyOptional({
    description: 'Pickup location longitude',
    example: 74.3587,
  })
  @IsOptional()
  @IsNumber()
  pickupLng?: number;

  @ApiPropertyOptional({
    description: 'Dropoff location latitude',
    example: 33.6844,
  })
  @IsOptional()
  @IsNumber()
  dropoffLat?: number;

  @ApiPropertyOptional({
    description: 'Dropoff location longitude',
    example: 73.0479,
  })
  @IsOptional()
  @IsNumber()
  dropoffLng?: number;

  @ApiProperty({
    description: 'Scheduled date for the service',
    example: '2025-01-20',
  })
  @IsDateString()
  scheduledDate: Date;

  @ApiProperty({
    description: 'Scheduled time for the service',
    example: '14:30:00',
  })
  @IsDateString()
  scheduledTime: Date;

  @ApiProperty({
    description: 'Duration of service in hours',
    example: 8,
    minimum: 1,
  })
  @IsNumber()
  durationHours: number;

  @ApiProperty({
    description: 'Number of guards required',
    example: 5,
    minimum: 1,
  })
  @IsNumber()
  guardCount: number;

  @ApiPropertyOptional({
    description: 'Guard tier ID for specialized guards',
    example: 'tier_123',
  })
  @IsOptional()
  @IsString()
  guardTierId?: string;

  @ApiPropertyOptional({
    description: 'Vehicle ID if transportation is needed',
    example: 'vehicle_123',
  })
  @IsOptional()
  @IsString()
  vehicleId?: string;

  @ApiProperty({
    description: 'Company ID providing the service',
    example: 'company_123',
  })
  @IsString()
  companyId: string;
}

export class UpdateBookingDto {
  @ApiPropertyOptional({
    description: 'Updated pickup location address',
    example: '789 New Street, Karachi, Pakistan',
  })
  @IsOptional()
  @IsString()
  pickupLocation?: string;

  @ApiPropertyOptional({
    description: 'Updated dropoff location address',
    example: '101 New Avenue, Lahore, Pakistan',
  })
  @IsOptional()
  @IsString()
  dropoffLocation?: string;

  @ApiPropertyOptional({
    description: 'Updated scheduled date',
    example: '2025-01-25',
  })
  @IsOptional()
  @IsDateString()
  scheduledDate?: Date;

  @ApiPropertyOptional({
    description: 'Updated scheduled time',
    example: '16:00:00',
  })
  @IsOptional()
  @IsDateString()
  scheduledTime?: Date;

  @ApiPropertyOptional({
    description: 'Updated duration in hours',
    example: 10,
    minimum: 1,
  })
  @IsOptional()
  @IsNumber()
  durationHours?: number;
}
