export class CreateCompanyDto {
  name: string;
  registrationNumber: string;
  address: string;
  phoneNumber: string;
  licenseImageUrl?: string;
  description?: string;
}

export class UpdateCompanyDto {
  name?: string;
  address?: string;
  phoneNumber?: string;
  licenseImageUrl?: string;
  description?: string;
}
