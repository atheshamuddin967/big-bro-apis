import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class SendMessageDto {
  @ApiProperty({
    description: 'Message text content',
    example: 'I am at the main entrance wearing a black uniform.',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content!: string;
}
