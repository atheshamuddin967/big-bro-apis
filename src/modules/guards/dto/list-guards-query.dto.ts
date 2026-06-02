import { ApiPropertyOptional } from '@nestjs/swagger';
import { GuardStatus, GuardTierCode } from '@prisma/client';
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

export class ListGuardsQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by branch',
    example: 'b1c2d3e4-...',
  })
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiPropertyOptional({
    description: 'Filter by guard tier',
    enum: GuardTierCode,
    example: 'STANDARD',
  })
  @IsOptional()
  @IsEnum(GuardTierCode)
  tierCode?: GuardTierCode;

  @ApiPropertyOptional({
    description: 'Filter by guard status',
    enum: GuardStatus,
    example: 'VERIFIED',
  })
  @IsOptional()
  @IsEnum(GuardStatus)
  status?: GuardStatus;

  @ApiPropertyOptional({
    description: 'Filter by online status',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isOnline?: boolean;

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
