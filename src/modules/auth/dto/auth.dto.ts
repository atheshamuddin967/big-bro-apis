import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({
    description: 'Firebase authentication token',
    example: 'eyJhbGciOiJSUzI1NiIsImtpZCI6Ij...',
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
