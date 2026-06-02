import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class PushTokenDto {
  @ApiProperty({
    description: 'Expo push notification token',
    example: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]',
  })
  @IsString()
  @Length(10, 512)
  token!: string;
}
