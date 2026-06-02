import { ApiProperty } from '@nestjs/swagger';
import { GuardDocumentType } from '@prisma/client';
import { IsEnum, IsUrl } from 'class-validator';

export class CreateGuardDocumentDto {
  @ApiProperty({
    description: 'Document type',
    enum: GuardDocumentType,
    example: 'CNIC',
  })
  @IsEnum(GuardDocumentType)
  type!: GuardDocumentType;

  @ApiProperty({
    description: 'URL to the uploaded document file',
    example: 'https://storage.example.com/guards/doc_123.pdf',
  })
  @IsUrl({ require_tld: false })
  fileUrl!: string;
}
