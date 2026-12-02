import { Body, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { AdminController } from '../common/admin-controller.decorator.js';
import { AdminUsersService } from './admin-users.service.js';
import { CreateUserByAdminDto } from './dto/create-user-by-admin.dto.js';

@AdminController('users')
export class AdminUsersController {
  constructor(private readonly usersService: AdminUsersService) { }

  @Post()
  create(@Body() body: CreateUserByAdminDto) {
    return this.usersService.create(body);
  }

  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  @Patch(':id/block')
  block(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.block(id);
  }

  @Patch(':id/unban')
  unban(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.unban(id);
  }
}
