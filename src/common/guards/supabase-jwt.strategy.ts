import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../modules/users/users.service';
import { UserContext } from '../../common/interfaces/user-context.interface';

interface SupabaseJwtPayload {
  sub: string;
  email?: string;
  user_metadata?: {
    full_name?: string;
    name?: string;
  };
}

@Injectable()
export class SupabaseJwtStrategy extends PassportStrategy(
  Strategy,
  'supabase-jwt',
) {
  constructor(
    private configService: ConfigService,
    private usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('SUPABASE_JWT_SECRET')!,
      algorithms: ['HS256'],
    });
  }

  async validate(payload: SupabaseJwtPayload): Promise<UserContext> {
    if (!payload.sub) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const userId = payload.sub;
    const email = payload.email ?? '';

    // Try to find user in your database
    let user = await this.usersService.findById(userId);

    // Lazy creation: if user doesn't exist, create from Supabase data
    if (!user) {
      const fullName =
        payload.user_metadata?.full_name ??
        payload.user_metadata?.name ??
        email.split('@')[0] ??
        'User';

      user = await this.usersService.createFromSupabase({
        id: userId,
        email,
        fullName,
      });
    }

    return {
      userId: user.id,
      email: user.email,
      role: user.role,
    };
  }
}
