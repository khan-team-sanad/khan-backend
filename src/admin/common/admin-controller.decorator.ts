import { applyDecorators, Controller, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/guards.roles.js';
import { Roles } from '../../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../../common/enums/enum_Roles.js';

/**
 * Admin dashboard controller: mounts the routes under /admin/<path>
 * and protects every route with JWT + ADMIN role.
 */
export function AdminController(path: string) {
  return applyDecorators(
    Controller(`admin/${path}`),
    UseGuards(JwtAuthGuard, RolesGuard),
    Roles(EnumRoles.ADMIN),
  );
}
