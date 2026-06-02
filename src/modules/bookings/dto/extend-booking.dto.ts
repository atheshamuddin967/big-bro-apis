import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class ExtendBookingDto {
  @ApiProperty({
    description: 'Extra minutes to extend the booking',
    example: 30,
    enum: [30, 60, 90],
  })
  @IsIn([30, 60, 90])
  extraMinutes!: 30 | 60 | 90;
}
