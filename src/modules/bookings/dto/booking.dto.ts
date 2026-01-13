export class CreateBookingDto {
  serviceCategory: string;
  pickupLocation: string;
  dropoffLocation?: string;
  pickupLat?: number;
  pickupLng?: number;
  dropoffLat?: number;
  dropoffLng?: number;
  scheduledDate: Date;
  scheduledTime: Date;
  durationHours: number;
  guardCount: number;
  guardTierId?: string;
  vehicleId?: string;
  companyId: string;
}

export class UpdateBookingDto {
  pickupLocation?: string;
  dropoffLocation?: string;
  scheduledDate?: Date;
  scheduledTime?: Date;
  durationHours?: number;
}
