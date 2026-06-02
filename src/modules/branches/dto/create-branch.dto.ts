import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Length, Max, Min } from 'class-validator';

export class CreateBranchDto {
  @ApiProperty({ description: 'Branch name', example: 'Riyadh Main Branch' })
  @IsString()
  @Length(2, 80)
  name!: string;

  @ApiProperty({ description: 'City code', example: 'RIY' })
  @IsString()
  @Length(2, 10)
  cityCode!: string;

  @ApiProperty({ description: 'Region code', example: 'RIY' })
  @IsString()
  @Length(2, 10)
  regionCode!: string;

  @ApiProperty({
    description: 'Initial dispatch search radius in km',
    example: 15,
  })
  @IsInt()
  @Min(1)
  @Max(50)
  dispatchBaseRadiusKm!: number;

  @ApiProperty({
    description: 'Maximum dispatch expansion radius in km',
    example: 100,
  })
  @IsInt()
  @Min(1)
  @Max(200)
  dispatchMaxRadiusKm!: number;
}
