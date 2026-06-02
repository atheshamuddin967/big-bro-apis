import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { SupabaseJwtStrategy } from './supabase-jwt.strategy';

describe('SupabaseJwtStrategy', () => {
  const strategy = new SupabaseJwtStrategy({
    get: jest.fn().mockReturnValue('test-secret'),
  } as unknown as ConfigService);

  it('populates user.role from the role claim', () => {
    expect(
      strategy.validate({
        sub: 'user-1',
        phone: '+2348012345678',
        role: 'GUARD',
      }),
    ).toMatchObject({
      id: 'user-1',
      userId: 'user-1',
      phone: '+2348012345678',
      role: UserRole.GUARD,
    });
  });

  it('rejects unknown roles', () => {
    expect(() =>
      strategy.validate({
        sub: 'user-1',
        phone: '+2348012345678',
        role: 'OWNER',
      }),
    ).toThrow(UnauthorizedException);
  });
});
