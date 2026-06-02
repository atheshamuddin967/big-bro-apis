import { ApiProperty } from '@nestjs/swagger';
import { GuardTierCode } from '@prisma/client';
import {
  IsEnum,
  IsPhoneNumber,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';

export class CreateGuardDto {
  @ApiProperty({
    description: 'Guard phone number in international format',
    example: '+966512345678',
  })
  @IsPhoneNumber()
  phone!: string;

  @ApiProperty({
    description: 'Guard full name',
    example: 'Khalid Al-Otaibi',
  })
  @IsString()
  @Length(2, 80)
  fullName!: string;

  @ApiProperty({
    description: 'Guard tier',
    enum: GuardTierCode,
    example: 'STANDARD',
  })
  @IsEnum(GuardTierCode)
  tierCode!: GuardTierCode;

  @ApiProperty({
    description: 'Branch UUID the guard belongs to',
    example: 'b1c2d3e4-f5a6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  branchId!: string;
}
