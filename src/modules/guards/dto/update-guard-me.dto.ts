import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsLatitude,
  IsLongitude,
  IsOptional,
} from 'class-validator';

export class UpdateGuardMeDto {
  @ApiPropertyOptional({
    description: 'Whether the guard is online and accepting dispatch offers',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isOnline?: boolean;

  @ApiPropertyOptional({
    description: 'Current latitude for dispatch proximity matching',
    example: 24.7136,
  })
  @IsOptional()
  @IsLatitude()
  currentLat?: number;

  @ApiPropertyOptional({
    description: 'Current longitude for dispatch proximity matching',
    example: 46.6753,
  })
  @IsOptional()
  @IsLongitude()
  currentLng?: number;
}
