import { IsString, IsNumber, IsOptional, IsDateString, IsEnum } from 'class-validator';
import { ServiceCategory } from '@prisma/client';

export class CreateBookingDto {
  @IsEnum(ServiceCategory)
  serviceCategory: ServiceCategory;

  @IsString()
  pickupLocation: string;

  @IsOptional()
  @IsString()
  dropoffLocation?: string;

  @IsOptional()
  @IsNumber()
  pickupLat?: number;

  @IsOptional()
  @IsNumber()
  pickupLng?: number;

  @IsOptional()
  @IsNumber()
  dropoffLat?: number;

  @IsOptional()
  @IsNumber()
  dropoffLng?: number;

  @IsDateString()
  scheduledDate: Date;

  @IsDateString()
  scheduledTime: Date;

  @IsNumber()
  durationHours: number;

  @IsNumber()
  guardCount: number;

  @IsOptional()
  @IsString()
  guardTierId?: string;

  @IsOptional()
  @IsString()
  vehicleId?: string;

  @IsString()
  companyId: string;
}

export class UpdateBookingDto {
  @IsOptional()
  @IsString()
  pickupLocation?: string;

  @IsOptional()
  @IsString()
  dropoffLocation?: string;

  @IsOptional()
  @IsDateString()
  scheduledDate?: Date;

  @IsOptional()
  @IsDateString()
  scheduledTime?: Date;

  @IsOptional()
  @IsNumber()
  durationHours?: number;
}
