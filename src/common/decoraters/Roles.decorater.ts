import { SetMetadata } from '@nestjs/common';
import { enumRoles } from '../enums/enum_Roles.js';
export const ROLES_KEY = 'roles';
export const Roles = (...roles: enumRoles[]) => SetMetadata(ROLES_KEY, roles);