import { Controller, Body, Patch, UseGuards, Get } from '@nestjs/common';
import { UserService } from './user.service.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { CurrentUser } from '../common/decoraters/user.decorater.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/guards.roles.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';

// Self-service only. Admin user management lives in src/admin/users.
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) { }

  @Roles(EnumRoles.CUSTOMER, EnumRoles.TECHNICIAN, EnumRoles.OWNER)
  @Patch()
  update(@CurrentUser('id') id: number, @Body() body : UpdateUserDto) {
    return this.userService.updateName(id, body);
  }


  @Get('me')
  @Roles(EnumRoles.CUSTOMER, EnumRoles.TECHNICIAN, EnumRoles.OWNER)
  getMe(@CurrentUser('id') id: number) {
    return this.userService.getById(id);
  }
}
