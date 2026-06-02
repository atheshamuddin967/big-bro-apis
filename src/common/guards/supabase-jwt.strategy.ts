import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserRole } from '@prisma/client';
import type { UserContext } from '../../common/interfaces/user-context.interface';

interface SupabaseJwtPayload {
  sub?: string;
  phone?: string;
  role?: string;
}

@Injectable()
export class SupabaseJwtStrategy extends PassportStrategy(
  Strategy,
  'supabase-jwt',
) {
  constructor(private configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('SUPABASE_JWT_SECRET')!,
      algorithms: ['HS256'],
    });
  }

  validate(payload: SupabaseJwtPayload): UserContext {
    if (!payload.sub) {
      throw new UnauthorizedException({
        errorCode: 'TOKEN_INVALID',
        message: 'Invalid token payload',
      });
    }

    const role = payload.role as UserRole | undefined;
    if (!role || !Object.values(UserRole).includes(role)) {
      throw new UnauthorizedException({
        errorCode: 'ROLE_UNKNOWN',
        message: 'Unknown role claim',
      });
    }

    return {
      userId: payload.sub,
      id: payload.sub,
      phone: payload.phone || '',
      supabaseUid: payload.sub,
      role,
    };
  }
}
