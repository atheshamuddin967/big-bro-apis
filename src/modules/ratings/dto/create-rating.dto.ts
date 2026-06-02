import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RatingToType } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CreateRatingDto {
  @ApiProperty({
    description: 'Booking UUID being rated',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  bookingId!: string;

  @ApiProperty({
    description: 'Entity type being rated',
    enum: RatingToType,
    example: 'GUARD',
  })
  @IsEnum(RatingToType)
  toType!: RatingToType;

  @ApiProperty({
    description: 'UUID of the entity being rated',
    example: 'g1h2i3j4-...',
  })
  @IsUUID()
  toId!: string;

  @ApiProperty({
    description: 'Star rating (1-5)',
    example: 5,
  })
  @IsInt()
  @Min(1)
  @Max(5)
  stars!: number;

  @ApiPropertyOptional({
    description: 'Optional review comment',
    example: 'Professional and punctual. Highly recommended.',
  })
  @IsOptional()
  @IsString()
  @Length(1, 500)
  comment?: string;
}
