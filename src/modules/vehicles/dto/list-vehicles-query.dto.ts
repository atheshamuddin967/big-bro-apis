import { ApiPropertyOptional } from '@nestjs/swagger';
import { VehicleCategoryCode } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class ListVehiclesQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by branch',
    example: 'b1c2d3e4-...',
  })
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiPropertyOptional({
    description: 'Filter by category',
    enum: VehicleCategoryCode,
    example: 'SUV',
  })
  @IsOptional()
  @IsEnum(VehicleCategoryCode)
  categoryCode?: VehicleCategoryCode;

  @ApiPropertyOptional({ description: 'Filter by availability', example: true })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isAvailable?: boolean;

  @ApiPropertyOptional({
    description: 'Results per page (max 100)',
    example: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  take: number = 50;

  @ApiPropertyOptional({
    description: 'Results to skip for pagination',
    example: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip: number = 0;
}
