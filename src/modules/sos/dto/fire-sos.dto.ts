import { ApiProperty } from '@nestjs/swagger';
import { IsLatitude, IsLongitude, IsUUID } from 'class-validator';

export class FireSosDto {
  @ApiProperty({
    description: 'Booking UUID where the emergency occurred',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  bookingId!: string;

  @ApiProperty({
    description: 'Current latitude of the incident',
    example: 24.7136,
  })
  @IsLatitude()
  lat!: number;

  @ApiProperty({
    description: 'Current longitude of the incident',
    example: 46.6753,
  })
  @IsLongitude()
  lng!: number;
}
