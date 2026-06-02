import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

export class RequestOtpDto {
  @ApiProperty({
    description: 'Phone number in international format',
    example: '+966512345678',
  })
  @IsString()
  phone!: string;
}

export class VerifyOtpDto extends RequestOtpDto {
  @ApiProperty({
    description: '6-digit OTP code sent via SMS',
    example: '483921',
  })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code!: string;
}
