import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { QuoteBookingDto } from '../../pricing/dto/quote-booking.dto';

export class QuoteBookingRequestDto extends QuoteBookingDto {
  @ApiPropertyOptional({
    description: 'Whether this is a custom/company-specific request',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isCustomRequest?: boolean;

  @ApiPropertyOptional({
    description: 'Request a specific company',
    example: 'a1b2c3d4-...',
  })
  @IsOptional()
  @IsUUID()
  requestedCompanyId?: string;

  @ApiPropertyOptional({
    description: 'Request a specific vehicle',
    example: 'e5f6g7h8-...',
  })
  @IsOptional()
  @IsUUID()
  requestedVehicleId?: string;
}
