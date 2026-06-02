import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { GuardTierCode } from '@prisma/client';

export class ListPublicGuardsQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by company',
    example: 'a1b2c3d4-...',
  })
  @IsOptional()
  @IsUUID()
  companyId?: string;

  @ApiPropertyOptional({ description: 'Filter by region code', example: 'RIY' })
  @IsOptional()
  @IsString()
  regionCode?: string;

  @ApiPropertyOptional({
    description: 'Filter by guard tier',
    enum: GuardTierCode,
    example: 'STANDARD',
  })
  @IsOptional()
  @IsIn(Object.values(GuardTierCode))
  tier?: GuardTierCode;

  @ApiPropertyOptional({
    description: 'Results per page (max 50)',
    example: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  take: number = 20;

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
