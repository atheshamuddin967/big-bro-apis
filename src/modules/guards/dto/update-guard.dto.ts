import { ApiPropertyOptional } from '@nestjs/swagger';
import { GuardStatus, GuardTierCode } from '@prisma/client';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';

export class UpdateGuardDto {
  @ApiPropertyOptional({
    description: 'Assign to a different branch',
    example: 'b1c2d3e4-...',
  })
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiPropertyOptional({
    description: 'Upgrade or downgrade guard tier',
    enum: GuardTierCode,
    example: 'ELITE',
  })
  @IsOptional()
  @IsEnum(GuardTierCode)
  tierCode?: GuardTierCode;

  @ApiPropertyOptional({
    description: 'Update verification/employment status',
    enum: GuardStatus,
    example: 'VERIFIED',
  })
  @IsOptional()
  @IsEnum(GuardStatus)
  status?: GuardStatus;
}
