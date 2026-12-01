import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { MEMBER_SCOPE_DENIED } from '../../common/access-scope';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { RequestUser, UserRole } from '../user-role.enum';

/**
 * Applies to every route. A socio cannot send another memberId in the body
 * or the query. New POST handlers are covered without a path list; the use
 * case still binds the id from the JWT before it writes.
 */
@Injectable()
export class MemberScopeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: RequestUser }>();
    const user = request.user;

    if (!user || user.role !== UserRole.SOCIO) {
      return true;
    }

    if (!user.memberId) {
      throw new ForbiddenException('Member scope requires a member id');
    }

    const requested = [
      this.readMemberId(request.body),
      this.readMemberId(request.query),
    ];

    for (const memberId of requested) {
      if (memberId && memberId !== user.memberId) {
        throw new ForbiddenException(MEMBER_SCOPE_DENIED);
      }
    }

    return true;
  }

  private readMemberId(source: unknown): string | undefined {
    if (!source || typeof source !== 'object') {
      return undefined;
    }

    const value = (source as { memberId?: unknown }).memberId;
    if (typeof value === 'string' && value.length > 0) {
      return value;
    }

    if (Array.isArray(value) && typeof value[0] === 'string' && value[0]) {
      return value[0];
    }

    return undefined;
  }
}
