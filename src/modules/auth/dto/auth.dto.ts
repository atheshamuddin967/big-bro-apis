import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({
    description: 'Supabase authentication token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  token: string;
}

export class RefreshTokenDto {
  @ApiProperty({
    description: 'Refresh token to get new access token',
    example: 'eyJhbGciOiJSUzI1NiIsImtpZCI6Ij...',
  })
  refreshToken: string;
}

export class LogoutDto {
  @ApiProperty({
    description: 'Device token for push notifications',
    example: 'device_token_123',
  })
  token: string;
}
