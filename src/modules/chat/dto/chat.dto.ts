import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class SendMessageDto {
  @ApiProperty({
    description: 'Message content',
    example: 'Hello, I need to discuss the security arrangements for my event.',
  })
  @IsString()
  content: string;

  @ApiProperty({
    description: 'Receiver user ID',
    example: 'user_abc123',
  })
  @IsString()
  receiverId: string;

  @ApiPropertyOptional({
    description: 'Associated booking ID (if message is related to a booking)',
    example: 'booking_xyz789',
  })
  @IsOptional()
  @IsString()
  bookingId?: string;

  @ApiPropertyOptional({
    description: 'Message type',
    example: 'text',
    enum: ['text', 'image', 'document', 'location'],
  })
  @IsOptional()
  @IsString()
  type?: string;
}
