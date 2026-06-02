import { IsString, IsNumber, IsOptional, IsBoolean } from 'class-validator';

export class CreateVehicleDto {
  @IsString()
  model: string;

  @IsString()
  @IsOptional()
  imageUrl?: string;

  @IsNumber()
  hourlyRate: number;

  @IsString()
  @IsOptional()
  description?: string;
}

export class UpdateVehicleDto {
  @IsString()
  @IsOptional()
  model?: string;

  @IsString()
  @IsOptional()
  imageUrl?: string;

  @IsNumber()
  @IsOptional()
  hourlyRate?: number;

  @IsString()
  @IsOptional()
  description?: string;
}

export class QueryVehiclesDto {
  @IsString()
  @IsOptional()
  companyId?: string;
}
