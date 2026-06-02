import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

export const PLATE_REGEX = /^[A-Z0-9- ]{2,15}$/i;

export class CreateVehicleDto {
  @ApiProperty({
    description: 'Branch UUID the vehicle belongs to',
    example: 'b1c2d3e4-...',
  })
  @IsUUID()
  branchId!: string;

  @ApiProperty({
    description: 'Vehicle category',
    enum: VehicleCategoryCode,
    example: 'SUV',
  })
  @IsEnum(VehicleCategoryCode)
  categoryCode!: VehicleCategoryCode;

  @ApiProperty({ description: 'Vehicle make', example: 'Toyota' })
  @IsString()
  @Length(2, 40)
  make!: string;

  @ApiProperty({ description: 'Vehicle model', example: 'Land Cruiser' })
  @IsString()
  @Length(1, 40)
  model!: string;

  @ApiProperty({ description: 'License plate', example: 'ABC 1234' })
  @IsString()
  @Matches(PLATE_REGEX, { message: 'plate must match /^[A-Z0-9- ]{2,15}$/i' })
  plate!: string;

  @ApiPropertyOptional({
    description: 'Vehicle photo URL',
    example: 'https://storage.example.com/vehicles/v_123.jpg',
  })
  @IsOptional()
  @IsUrl({ require_tld: false })
  photoUrl?: string;

  @ApiPropertyOptional({
    description: 'Whether the vehicle is available for dispatch',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}
