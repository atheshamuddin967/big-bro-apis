import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsString, Matches } from 'class-validator';

const E164_PATTERN = /^\+[1-9]\d{7,14}$/;

export class UpdateEmergencyContactsDto {
  @ApiProperty({
    description:
      'List of emergency contact phone numbers in E.164 format (max 5)',
    example: ['+966512345678', '+966598765432'],
  })
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @Matches(E164_PATTERN, { each: true })
  contacts!: string[];
}
