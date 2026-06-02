import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class SurgePeakBandDto {
  @ApiProperty({ description: 'Start hour in UTC (0-23)', example: 8 })
  @IsInt()
  @Min(0)
  @Max(23)
  startHourUtc!: number;

  @ApiProperty({ description: 'End hour in UTC (0-23)', example: 18 })
  @IsInt()
  @Min(0)
  @Max(23)
  endHourUtc!: number;

  @ApiProperty({
    description: 'Surge multiplier in basis points (10000 = 1.0x)',
    example: 15000,
  })
  @IsInt()
  @Min(10000)
  @Max(25000)
  multiplierBps!: number;
}

export class SurgeSupplyBandDto {
  @ApiPropertyOptional({
    description: 'Region code (null = global)',
    example: 'RIY',
  })
  @IsOptional()
  @IsString()
  regionCode?: string;

  @ApiProperty({
    description: 'Max available guards before surge kicks in',
    example: 50,
  })
  @IsInt()
  @Min(0)
  @Max(100000)
  maxAvailableGuards!: number;

  @ApiProperty({
    description: 'Surge multiplier in basis points',
    example: 12000,
  })
  @IsInt()
  @Min(10000)
  @Max(25000)
  multiplierBps!: number;
}

export class UpdateSurgeConfigDto {
  @ApiProperty({ description: 'Config version (must be 1)', example: 1 })
  @IsInt()
  @Min(1)
  @Max(1)
  version!: 1;

  @ApiProperty({
    description: 'Peak time surge bands (up to 24)',
    type: [SurgePeakBandDto],
  })
  @IsArray()
  @ArrayMaxSize(24)
  @ValidateNested({ each: true })
  @Type(() => SurgePeakBandDto)
  peakBands!: SurgePeakBandDto[];

  @ApiProperty({
    description: 'Supply-based surge bands (up to 100)',
    type: [SurgeSupplyBandDto],
  })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SurgeSupplyBandDto)
  supplyBands!: SurgeSupplyBandDto[];
}
