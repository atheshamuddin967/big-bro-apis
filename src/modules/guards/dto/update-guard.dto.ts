import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsBoolean, IsOptional } from 'class-validator';

export class UpdateGuardDto {
  @ApiPropertyOptional({
    description: 'Full name of the guard',
    example: 'Ahmed Khan',
  })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Age of the guard',
    example: 28,
    minimum: 18,
    maximum: 60,
  })
  @IsOptional()
  @IsNumber()
  age?: number;

  @ApiPropertyOptional({
    description: 'Years of experience in security',
    example: 5,
    minimum: 0,
  })
  @IsOptional()
  @IsNumber()
  experience?: number;

  @ApiPropertyOptional({
    description: 'CNIC (National Identity Card) number',
    example: '12345-6789012-3',
  })
  @IsOptional()
  @IsString()
  cnic?: string;

  @ApiPropertyOptional({
    description: 'URL to the guard profile image',
    example: 'https://example.com/guards/guard_123.jpg',
  })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional({
    description: 'Availability status of the guard',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}
