import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { GuardTierCode, VehicleCategoryCode } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  Min,
  ValidateNested,
} from 'class-validator';

export class PricingRowDto {
  @ApiProperty({
    description: 'Guard tier',
    enum: GuardTierCode,
    example: 'STANDARD',
  })
  @IsEnum(GuardTierCode)
  tierCode!: GuardTierCode;

  @ApiProperty({
    description: 'Vehicle category',
    enum: VehicleCategoryCode,
    example: 'SUV',
  })
  @IsEnum(VehicleCategoryCode)
  vehicleCategoryCode!: VehicleCategoryCode;

  @ApiProperty({
    description: 'Hourly rate in minor currency units (e.g. cents)',
    example: 15000,
  })
  @IsInt()
  @Min(0)
  hourlyRateMinor!: number;
}

export class UpsertPricingDto {
  @ApiPropertyOptional({
    description: 'Pricing rows to upsert (up to 60)',
    type: [PricingRowDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => PricingRowDto)
  rows!: PricingRowDto[];
}
