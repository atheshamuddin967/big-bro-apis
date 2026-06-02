import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { BookingStatus } from '@prisma/client';

export class TransitionBookingDto {
  @ApiProperty({
    description: 'Target booking status',
    enum: BookingStatus,
    example: 'CANCELLED',
  })
  @IsEnum(BookingStatus)
  to!: BookingStatus;
}
