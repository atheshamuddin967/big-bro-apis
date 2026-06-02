import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class RespondExtensionDto {
  @ApiProperty({
    description: 'Whether the extension request is accepted',
    example: true,
  })
  @IsBoolean()
  accept!: boolean;
}
