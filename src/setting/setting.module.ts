import { Module } from '@nestjs/common';
import { SettingService } from './setting.service.js';
import { SettingController } from './setting.controller.js';

@Module({
  controllers: [SettingController],
  providers: [SettingService],
})
export class SettingModule {}
