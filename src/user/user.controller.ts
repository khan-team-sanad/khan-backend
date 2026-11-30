import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { UserService } from './user.service.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { CurrentUser } from '../common/decoraters/user.decorater.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/guards.roles.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { CreateUserByAdminDto } from './dto/create-user-byAdmin.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) { }

  @Roles(EnumRoles.ADMIN)
  @Post('byAdmin')
  createUserByAdmin(@Body() body: CreateUserByAdminDto) {
    return this.userService.createUserByAdmin(body) ;
  }

  @Roles(EnumRoles.ADMIN)
  @Get()
  findAll() {
    return this.userService.findAll();
  }
  @Roles(EnumRoles.ADMIN)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.userService.findOne(+id);
  }
  @Roles(EnumRoles.CUSTOMER, EnumRoles.TECHNICIAN, EnumRoles.OWNER)
  @Patch()
  update(@CurrentUser('id') id: number, @Body() body : UpdateUserDto) {
    return this.userService.updateName(id, body);
  }


}
