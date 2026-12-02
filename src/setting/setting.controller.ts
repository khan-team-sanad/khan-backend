import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SettingService } from './setting.service.js';
import { UpdateSettingDto } from './dto/update-setting.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/guards.roles.js';

import { EnumRoles } from '../common/enums/enum_Roles.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { CurrentUser } from '../common/decoraters/user.decorater.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(EnumRoles.ADMIN)
@Controller('settings')
export class SettingController {
  constructor(private readonly settingService: SettingService) {}

  @Get()
  getAll() {
    return this.settingService.getAll();
  }

  @Get(':key')
  getById(@Param('key') key: string) {
    return this.settingService.getById(key);
  }

  @Patch(':key')
  update(
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
    @CurrentUser('id') adminId  : number,
  ) {
    return this.settingService.update(key, dto, adminId);
  }
}