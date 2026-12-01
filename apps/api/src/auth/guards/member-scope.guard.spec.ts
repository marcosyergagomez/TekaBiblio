import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MEMBER_SCOPE_DENIED } from '../../common/access-scope';
import { RequestUser, UserRole } from '../user-role.enum';
import { MemberScopeGuard } from './member-scope.guard';

type RequestShape = {
  method: string;
  path: string;
  body?: Record<string, unknown>;
  query?: Record<string, unknown>;
  user?: RequestUser;
};

function createContext(request: RequestShape): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ body: {}, query: {}, ...request }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('MemberScopeGuard', () => {
  let guard: MemberScopeGuard;
  let reflector: { getAllAndOverride: jest.Mock };

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    };

    guard = new MemberScopeGuard(reflector as unknown as Reflector);
  });

  it('allows non-socio users without member scope checks', () => {
    const context = createContext({
      method: 'POST',
      path: '/payments',
      body: { memberId: 'member_2' },
      user: {
        userId: 'u_admin',
        role: UserRole.ADMIN_GLOBAL,
      },
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('requires a member id on the socio token', () => {
    const context = createContext({
      method: 'POST',
      path: '/reservations',
      body: { memberId: 'member_1' },
      user: {
        userId: 'u_member',
        role: UserRole.SOCIO,
      },
    });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('denies a socio memberId on any path, not only a hard-coded route list', () => {
    const context = createContext({
      method: 'POST',
      path: '/payments',
      body: { memberId: 'member_2' },
      user: {
        userId: 'u_member',
        role: UserRole.SOCIO,
        memberId: 'member_1',
        branchId: 'branch_sur',
      },
    });

    expect(() => guard.canActivate(context)).toThrow(MEMBER_SCOPE_DENIED);
  });

  it('does not reveal either member id when access is denied', () => {
    const context = createContext({
      method: 'POST',
      path: '/reservations',
      body: { memberId: 'member_2' },
      user: {
        userId: 'u_member',
        role: UserRole.SOCIO,
        memberId: 'member_1',
      },
    });

    expect(() => guard.canActivate(context)).toThrow(MEMBER_SCOPE_DENIED);
    try {
      guard.canActivate(context);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      expect(message).not.toContain('member_1');
      expect(message).not.toContain('member_2');
    }
  });

  it('denies a different memberId in the query', () => {
    const context = createContext({
      method: 'GET',
      path: '/loans',
      query: { memberId: 'member_2' },
      user: {
        userId: 'u_member',
        role: UserRole.SOCIO,
        memberId: 'member_1',
      },
    });

    expect(() => guard.canActivate(context)).toThrow(MEMBER_SCOPE_DENIED);
  });

  it('allows a socio to name their own member id', () => {
    const context = createContext({
      method: 'POST',
      path: '/reservations',
      body: { memberId: 'member_1' },
      user: {
        userId: 'u_member',
        role: UserRole.SOCIO,
        memberId: 'member_1',
      },
    });

    expect(guard.canActivate(context)).toBe(true);
  });
});
