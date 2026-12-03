import { Body, Get, Param, Patch } from '@nestjs/common';
import { AdminController } from '../common/admin-controller.decorator.js';
import { CurrentUser } from '../../common/decoraters/user.decorater.js';
import { AdminSettingsService } from './admin-settings.service.js';
import { UpdateSettingDto } from './dto/update-setting.dto.js';

@AdminController('settings')
export class AdminSettingsController {
  constructor(private readonly settingsService: AdminSettingsService) {}

  @Get()
  getAll() {
    return this.settingsService.getAll();
  }

  @Get(':key')
  getById(@Param('key') key: string) {
    return this.settingsService.getById(key);
  }

  @Patch(':key')
  update(
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
    @CurrentUser('id') adminId: number,
  ) {
    return this.settingsService.update(key, dto, adminId);
  }
}
