import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class WidenCustomRequestDto {
  @ApiProperty({
    description: 'Booking ID to widen dispatch for',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  bookingId!: string;
}
