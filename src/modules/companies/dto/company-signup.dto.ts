import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsObject,
  IsPhoneNumber,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Prisma } from '@prisma/client';

export class CompanySignupOwnerDto {
  @ApiProperty({
    description: 'Owner phone number in international format',
    example: '+966512345678',
  })
  @IsPhoneNumber()
  phone!: string;

  @ApiProperty({
    description: 'Owner full name',
    example: 'Ahmed Al-Rashid',
  })
  @IsString()
  @Length(2, 80)
  fullName!: string;
}

export class CompanySignupDto {
  @ApiProperty({
    description: 'Registered company name',
    example: 'Elite Security Solutions Co.',
  })
  @IsString()
  @Length(2, 100)
  name!: string;

  @ApiProperty({
    description: 'Official business license number',
    example: 'LIC-2024-98765',
  })
  @IsString()
  @Length(2, 80)
  licenseNumber!: string;

  @ApiPropertyOptional({
    description: 'Payout method configuration (JSON)',
    example: { type: 'bank_transfer', iban: 'SA1234567890' },
  })
  @IsObject()
  payoutMethod!: Prisma.InputJsonValue;

  @ApiProperty({
    description: 'Company owner information',
    type: CompanySignupOwnerDto,
  })
  @ValidateNested()
  @Type(() => CompanySignupOwnerDto)
  owner!: CompanySignupOwnerDto;
}
