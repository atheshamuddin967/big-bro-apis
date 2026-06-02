import { Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { RolesGuard } from './roles.guard';

const executionContext = (role?: UserRole) =>
  ({
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: () => ({
      getRequest: () => ({ user: role ? { role } : undefined }),
    }),
  }) as any;

describe('RolesGuard', () => {
  it('allows a matching role', () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue([UserRole.USER, UserRole.GUARD]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(executionContext(UserRole.GUARD))).toBe(true);
  });

  it('denies a mismatched role', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRole.USER]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(() => guard.canActivate(executionContext(UserRole.GUARD))).toThrow(
      ForbiddenException,
    );
  });
});
