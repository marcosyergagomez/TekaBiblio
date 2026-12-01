import { ForbiddenException } from '@nestjs/common';
import { RequestUser, UserRole } from '../auth/user-role.enum';

export const MEMBER_SCOPE_DENIED = 'Out-of-scope member access';

export function isBranchStaff(user?: RequestUser): boolean {
  return (
    user?.role === UserRole.ADMIN_SEDE || user?.role === UserRole.BIBLIOTECARIO
  );
}

export function isMemberStaff(user?: RequestUser): boolean {
  return user?.role === UserRole.ADMIN_GLOBAL || isBranchStaff(user);
}

/** Branch of the caller. For a socio this is the JWT claim, not a client field. */
export function actorBranchId(user?: RequestUser): string | undefined {
  return user?.branchId;
}

export function enforceMemberScope(
  user: RequestUser | undefined,
  ownerMemberId: string,
): void {
  if (user?.role !== UserRole.SOCIO) {
    return;
  }

  if (!user.memberId || user.memberId !== ownerMemberId) {
    throw new ForbiddenException(MEMBER_SCOPE_DENIED);
  }
}

/**
 * Member id used by a use case.
 * A socio is bound to the JWT. A different id in the request is denied
 * without echoing either identifier. Staff may name the member; branch
 * limits stay in the existing branch scope.
 * Missing user keeps the requested id so in-process policy tests can run.
 */
export function resolveActorMemberId(
  user: RequestUser | undefined,
  requestedMemberId: string,
): string {
  if (!user) {
    return requestedMemberId;
  }

  if (user.role === UserRole.SOCIO) {
    if (!user.memberId) {
      throw new ForbiddenException('Member scope requires a member id');
    }

    if (requestedMemberId !== user.memberId) {
      throw new ForbiddenException(MEMBER_SCOPE_DENIED);
    }

    return user.memberId;
  }

  if (isMemberStaff(user)) {
    return requestedMemberId;
  }

  throw new ForbiddenException(MEMBER_SCOPE_DENIED);
}

export function enforceBranchScope(
  user: RequestUser | undefined,
  relatedBranchIds: Array<string | undefined>,
): void {
  if (!isBranchStaff(user)) {
    return;
  }

  if (!user?.branchId) {
    throw new ForbiddenException('Branch scope requires a branch id');
  }

  if (!relatedBranchIds.includes(user.branchId)) {
    throw new ForbiddenException('Out-of-scope branch access');
  }
}

export function scopedMemberFilter(
  user: RequestUser | undefined,
  requested?: string,
): string | undefined {
  if (user?.role === UserRole.SOCIO) {
    if (!user.memberId) {
      throw new ForbiddenException('Member scope requires a member id');
    }

    if (requested && requested !== user.memberId) {
      throw new ForbiddenException(MEMBER_SCOPE_DENIED);
    }

    return user.memberId;
  }

  return requested;
}

export function branchScopeId(user?: RequestUser): string | undefined {
  if (!isBranchStaff(user)) {
    return undefined;
  }

  if (!user?.branchId) {
    throw new ForbiddenException('Branch scope requires a branch id');
  }

  return user.branchId;
}

export function assertBranchFilter(
  user: RequestUser | undefined,
  requested?: string,
): void {
  const scope = branchScopeId(user);
  if (!scope || !requested || requested === scope) {
    return;
  }

  throw new ForbiddenException('Out-of-scope branch access');
}
