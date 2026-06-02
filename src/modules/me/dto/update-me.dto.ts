import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateMeDto {
  @ApiPropertyOptional({
    description: 'Display name shown on profile and bookings',
    example: 'John Doe',
    minLength: 2,
    maxLength: 80,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Public profile photo URL',
    example: 'https://example.com/avatars/john.jpg',
  })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(2000)
  photoUrl?: string;
}
