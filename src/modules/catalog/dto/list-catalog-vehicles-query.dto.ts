import { ApiPropertyOptional } from '@nestjs/swagger';
import { VehicleCategoryCode } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ListCatalogVehiclesQueryDto {
  @ApiPropertyOptional({
    description: 'Search query for vehicle make/model',
    example: 'Toyota',
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;

  @ApiPropertyOptional({
    description: 'Filter by vehicle category',
    enum: VehicleCategoryCode,
    example: 'SUV',
  })
  @IsOptional()
  @IsEnum(VehicleCategoryCode)
  category?: VehicleCategoryCode;

  @ApiPropertyOptional({
    description: 'Filter by region code',
    example: 'RIY',
  })
  @IsOptional()
  @IsString()
  @Length(2, 10)
  region?: string;

  @ApiPropertyOptional({
    description: 'Number of results per page (max 50)',
    example: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  take: number = 20;

  @ApiPropertyOptional({
    description: 'Number of results to skip (for pagination)',
    example: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip: number = 0;
}
