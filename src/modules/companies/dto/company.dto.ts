import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class CreateCompanyDto {
  @ApiProperty({
    description: 'Company name',
    example: 'SecureGuard Services Pvt Ltd',
  })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Official registration number',
    example: 'REG-123456789',
  })
  @IsString()
  registrationNumber: string;

  @ApiProperty({
    description: 'Company registered address',
    example: '123 Business Plaza, Main Boulevard, Gulberg III, Lahore',
  })
  @IsString()
  address: string;

  @ApiProperty({
    description: 'Company contact phone number',
    example: '+923001234567',
  })
  @IsString()
  phoneNumber: string;

  @ApiPropertyOptional({
    description: 'URL to the license image document',
    example: 'https://example.com/licenses/license_123.jpg',
  })
  @IsOptional()
  @IsString()
  licenseImageUrl?: string;

  @ApiPropertyOptional({
    description: 'Company description and services offered',
    example:
      'Providing top-tier security services including event security, VIP protection, and residential security across Pakistan.',
  })
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateCompanyDto {
  @ApiPropertyOptional({
    description: 'Updated company name',
    example: 'Elite Security Solutions',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: 'Updated company address',
    example: '456 New Business Center, Islamabad',
  })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({
    description: 'Updated phone number',
    example: '+923009876543',
  })
  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @ApiPropertyOptional({
    description: 'Updated license image URL',
    example: 'https://example.com/licenses/license_new.jpg',
  })
  @IsOptional()
  @IsString()
  licenseImageUrl?: string;

  @ApiPropertyOptional({
    description: 'Updated company description',
    example: 'Leading security company with 15+ years of experience.',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
