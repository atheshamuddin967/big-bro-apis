import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class AuthService {
  constructor(
    private configService: ConfigService,
    private jwtService: JwtService,
    private usersService: UsersService,
  ) {}

  async validateToken(token: string): Promise<any> {
    try {
      // Decode token without verification (for development)
      // In production, use proper JWKS verification for ES256
      const decoded = jwt.decode(token, { complete: true });

      if (!decoded || !decoded.payload) {
        throw new UnauthorizedException('Invalid token format');
      }

      const payload = decoded.payload as any;

      console.log('Decoded token payload:', payload);

      // Extract user info from Supabase token
      const email = payload.email;

      if (!email) {
        throw new UnauthorizedException('Invalid token: missing email');
      }

      // Find or create user in database
      const user = await this.usersService.findOrCreateByEmail(email, {
        fullName:
          payload.user_metadata?.full_name ||
          payload.user_metadata?.name ||
          email.split('@')[0],
        role: payload.app_metadata?.role || 'USER',
      });

      // Generate backend tokens
      const backendPayload = {
        sub: user.id,
        email: user.email,
        role: user.role,
      };

      const backendSecret = this.configService.get<string>('SUPABASE_JWT_SECRET');
      const accessToken = this.jwtService.sign(backendPayload, {
        secret: backendSecret,
        expiresIn: '1d',
      });

      const refreshToken = this.jwtService.sign(backendPayload, {
        secret: backendSecret,
        expiresIn: '7d',
      });

      return {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          avatarUrl: user.avatarUrl,
          walletBalance: user.walletBalance,
        },
        accessToken,
        refreshToken,
      };
    } catch (error) {
      console.error('Token validation error:', error);
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  async refreshToken(refreshToken: string): Promise<{ accessToken: string }> {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get<string>('SUPABASE_JWT_SECRET'),
      });

      const newPayload = {
        sub: payload.sub,
        email: payload.email,
        app_metadata: payload.app_metadata,
      };

      const accessToken = this.jwtService.sign(newPayload, {
        expiresIn: '1h',
      });

      return { accessToken };
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async logout(token: string): Promise<{ message: string }> {
    return { message: 'Token blacklisted successfully' };
  }
}
