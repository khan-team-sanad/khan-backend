import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EnumRoles } from '../enums/enum_Roles.js';
import { ROLES_KEY } from '../decoraters/roles.decorater.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<EnumRoles[]>(ROLES_KEY, [
      context.getHandler(), // ال method
      context.getClass(), // ال controller
    ]);

    if (!roles) return true;

    // Must run after JwtAuthGuard; without a user the route is denied instead of crashing.
    const { user } = context.switchToHttp().getRequest();
    if (!user) return false;

    if (user.role == EnumRoles.ADMIN) return true;

    return roles.includes(user.role);
  }
}
