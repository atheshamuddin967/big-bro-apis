import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class CreateNotificationDto {
  @ApiProperty({
    description: 'User ID to send the notification to',
    example: 'user_abc123',
  })
  @IsString()
  userId: string;

  @ApiProperty({
    description: 'Notification title',
    example: 'Booking Confirmed',
  })
  @IsString()
  title: string;

  @ApiProperty({
    description: 'Notification body/message content',
    example:
      'Your security booking for January 20th has been confirmed. 5 guards have been assigned.',
  })
  @IsString()
  body: string;

  @ApiPropertyOptional({
    description: 'Notification type/category',
    example: 'BOOKING_UPDATE',
    enum: ['BOOKING_UPDATE', 'PAYMENT', 'CHAT', 'SYSTEM', 'PROMOTION'],
  })
  @IsOptional()
  @IsString()
  type?: string;
}
