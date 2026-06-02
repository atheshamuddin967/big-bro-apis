import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class UpdateBranchDto {
  @ApiPropertyOptional({
    description: 'Branch name',
    example: 'Riyadh North Branch',
  })
  @IsOptional()
  @IsString()
  @Length(2, 80)
  name?: string;

  @ApiPropertyOptional({ description: 'City code', example: 'JED' })
  @IsOptional()
  @IsString()
  @Length(2, 10)
  cityCode?: string;

  @ApiPropertyOptional({ description: 'Region code', example: 'JED' })
  @IsOptional()
  @IsString()
  @Length(2, 10)
  regionCode?: string;

  @ApiPropertyOptional({
    description: 'Initial dispatch search radius in km',
    example: 20,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  dispatchBaseRadiusKm?: number;

  @ApiPropertyOptional({
    description: 'Maximum dispatch expansion radius in km',
    example: 150,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  dispatchMaxRadiusKm?: number;
}
