import { applyDecorators, Controller, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/guards.roles.js';
import { Roles } from '../../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../../common/enums/enum_Roles.js';

export function AdminController(path: string) {
  return applyDecorators(
    Controller(`admin/${path}`),
    UseGuards(JwtAuthGuard, RolesGuard),
    Roles(EnumRoles.ADMIN),
  );
}
