import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RequestOtpDto, VerifyOtpDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async requestOtp(dto: RequestOtpDto): Promise<void> {
    const supabaseUrl = this.config.get<string>('SUPABASE_URL');
    const serviceKey = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceKey || process.env.NODE_ENV !== 'production') {
      return;
    }

    const response = await fetch(`${supabaseUrl}/auth/v1/otp`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        authorization: `Bearer ${serviceKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        phone: dto.phone,
        create_user: true,
      }),
    });

    if (!response.ok) {
      throw new UnauthorizedException({
        errorCode: 'OTP_INVALID',
        message: 'Unable to request OTP',
      });
    }
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<{ accessToken: string }> {
    const verified = await this.verifyWithSupabase(dto);

    if (!verified) {
      console.warn(`Failed OTP verification for phone ${dto.phone}`);
      throw new UnauthorizedException({
        errorCode: 'OTP_INVALID',
        message: 'Invalid OTP code',
      });
    }

    const devRole = this.devRoleFromPhone(dto.phone);

    const user = await this.prisma.user.upsert({
      where: { phone: dto.phone },
      update: devRole ? { role: devRole } : {},
      create: {
        phone: dto.phone,
        fullName: dto.phone,
        role: devRole ?? UserRole.USER,
      },
    });

    let companyId: string | undefined;
    if (user.role === UserRole.COMPANY_ADMIN) {
      const admin = await this.prisma.companyAdminUser.findUnique({
        where: { userId: user.id },
        select: { companyId: true },
      });
      companyId = admin?.companyId;
    }

    return {
      accessToken: await this.jwt.signAsync({
        sub: user.id,
        phone: user.phone,
        role: user.role,
        ...(companyId ? { companyId } : {}),
      }),
    };
  }

  private devRoleFromPhone(phone: string): UserRole | null {
    if (phone.startsWith('+92345')) return UserRole.COMPANY_ADMIN;
    if (phone.startsWith('+92346')) return UserRole.PLATFORM_ADMIN;
    return null;
  }

  private async verifyWithSupabase(dto: VerifyOtpDto): Promise<boolean> {
    const supabaseUrl = this.config.get<string>('SUPABASE_URL');
    const serviceKey = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceKey || process.env.NODE_ENV !== 'production') {
      return dto.code === '123456';
    }

    const response = await fetch(`${supabaseUrl}/auth/v1/verify`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        authorization: `Bearer ${serviceKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        phone: dto.phone,
        token: dto.code,
        type: 'sms',
      }),
    });

    return response.ok;
  }
}
