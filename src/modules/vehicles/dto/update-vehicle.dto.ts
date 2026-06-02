import { ApiPropertyOptional } from '@nestjs/swagger';
import { VehicleCategoryCode } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
import { PLATE_REGEX } from './create-vehicle.dto';

export class UpdateVehicleDto {
  @ApiPropertyOptional({ description: 'Branch UUID', example: 'b1c2d3e4-...' })
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiPropertyOptional({
    description: 'Vehicle category',
    enum: VehicleCategoryCode,
    example: 'SEDAN',
  })
  @IsOptional()
  @IsEnum(VehicleCategoryCode)
  categoryCode?: VehicleCategoryCode;

  @ApiPropertyOptional({ description: 'Vehicle make', example: 'BMW' })
  @IsOptional()
  @IsString()
  @Length(2, 40)
  make?: string;

  @ApiPropertyOptional({ description: 'Vehicle model', example: '5 Series' })
  @IsOptional()
  @IsString()
  @Length(1, 40)
  model?: string;

  @ApiPropertyOptional({ description: 'License plate', example: 'XYZ 5678' })
  @IsOptional()
  @IsString()
  @Matches(PLATE_REGEX)
  plate?: string;

  @ApiPropertyOptional({ description: 'Vehicle photo URL' })
  @IsOptional()
  @IsUrl({ require_tld: false })
  photoUrl?: string;

  @ApiPropertyOptional({
    description: 'Whether the vehicle is available for dispatch',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}
