import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { GuardTierCode, VehicleCategoryCode } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class QuoteStopDto {
  @ApiProperty({ description: 'Stop latitude', example: 24.7136 })
  @Type(() => Number)
  @Min(-90)
  @Max(90)
  lat!: number;

  @ApiProperty({ description: 'Stop longitude', example: 46.6753 })
  @Type(() => Number)
  @Min(-180)
  @Max(180)
  lng!: number;

  @ApiPropertyOptional({
    description: 'Stop address label',
    example: 'Riyadh Airport Terminal 1',
  })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  address?: string;
}

export class QuoteBookingDto {
  @ApiProperty({
    description: 'Guard tier code',
    enum: GuardTierCode,
    example: 'STANDARD',
  })
  @IsEnum(GuardTierCode)
  tierCode!: GuardTierCode;

  @ApiProperty({
    description: 'Vehicle category code',
    enum: VehicleCategoryCode,
    example: 'SUV',
  })
  @IsEnum(VehicleCategoryCode)
  vehicleCategoryCode!: VehicleCategoryCode;

  @ApiProperty({ description: 'Pickup latitude', example: 24.7136 })
  @Type(() => Number)
  @Min(-90)
  @Max(90)
  pickupLat!: number;

  @ApiProperty({ description: 'Pickup longitude', example: 46.6753 })
  @Type(() => Number)
  @Min(-180)
  @Max(180)
  pickupLng!: number;

  @ApiPropertyOptional({ description: 'Dropoff latitude', example: 24.7743 })
  @IsOptional()
  @Type(() => Number)
  @Min(-90)
  @Max(90)
  dropoffLat?: number;

  @ApiPropertyOptional({ description: 'Dropoff longitude', example: 46.7386 })
  @IsOptional()
  @Type(() => Number)
  @Min(-180)
  @Max(180)
  dropoffLng?: number;

  @ApiPropertyOptional({
    description: 'Intermediate stops (up to 25)',
    type: [QuoteStopDto],
  })
  @IsOptional()
  @ArrayMaxSize(25)
  @ValidateNested({ each: true })
  @Type(() => QuoteStopDto)
  stops?: QuoteStopDto[];

  @ApiProperty({
    description: 'Duration in minutes',
    example: 120,
  })
  @Type(() => Number)
  @IsInt()
  @Min(30)
  @Max(1440)
  durationMin!: number;

  @ApiProperty({
    description: 'Region code',
    example: 'RIY',
  })
  @IsString()
  @Length(2, 10)
  regionCode!: string;

  @ApiPropertyOptional({
    description: 'Scheduled start time (omitted for immediate booking)',
    example: '2025-06-01T14:00:00Z',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  scheduledFor?: Date;

  @ApiPropertyOptional({
    description: 'Number of guards (default 1, max 20)',
    example: 2,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  guardCount: number = 1;

  @ApiPropertyOptional({
    description: 'Number of vehicles (default 0, max 10)',
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10)
  vehicleCount: number = 0;

  @ApiPropertyOptional({
    description: 'Currency ISO code (defaults to SAR)',
    example: 'SAR',
  })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;
}
