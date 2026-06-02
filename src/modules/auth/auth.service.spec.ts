import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const user = {
    id: 'user-1',
    phone: '+2348012345678',
    role: UserRole.USER,
  };

  const makeService = () => {
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue(user),
      },
    };
    const jwt = {
      signAsync: jest.fn().mockResolvedValue('signed.jwt'),
    };
    const config = {
      get: jest.fn().mockReturnValue(undefined),
    };

    return {
      service: new AuthService(
        config as unknown as ConfigService,
        jwt as unknown as JwtService,
        prisma as any,
      ),
      prisma,
      jwt,
    };
  };

  it('requestOtp returns void when Supabase env is absent in dev', async () => {
    const { service } = makeService();

    await expect(
      service.requestOtp({ phone: '+2348012345678' }),
    ).resolves.toBeUndefined();
  });

  it('verifyOtp creates a USER on first verify and returns a role-bearing JWT', async () => {
    const { service, prisma, jwt } = makeService();

    await expect(
      service.verifyOtp({ phone: '+2348012345678', code: '123456' }),
    ).resolves.toEqual({ accessToken: 'signed.jwt' });
    expect(prisma.user.upsert).toHaveBeenCalledWith({
      where: { phone: '+2348012345678' },
      update: {},
      create: {
        phone: '+2348012345678',
        fullName: '+2348012345678',
        role: UserRole.USER,
      },
    });
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: user.id,
      phone: user.phone,
      role: user.role,
    });
  });

  it('verifyOtp rejects invalid codes', async () => {
    const { service } = makeService();

    await expect(
      service.verifyOtp({ phone: '+2348012345678', code: '000000' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
