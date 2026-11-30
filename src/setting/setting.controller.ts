import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { SettingService } from './setting.service.js';
import { CreateSettingDto } from './dto/create-setting.dto.js';
import { UpdateSettingDto } from './dto/update-setting.dto.js';

@Controller('setting')
export class SettingController {
  constructor(private readonly settingService: SettingService) {}

  @Post()
  upsert(@Body() createSettingDto: CreateSettingDto, @Body('updatedByAdminId') updatedByAdminId: number) {
    return this.settingService.upsert(createSettingDto, updatedByAdminId);
  }

  @Get()
  findAll() {
    return this.settingService.findAll();
  }

  @Post('batch')
  findMany(@Body() body: { keys: string[] }) {
    return this.settingService.findMany(body.keys);
  }

  @Get(':key')
  findOne(@Param('key') key: string) {
    return this.settingService.findOne(key);
  }

  @Patch(':key')
  update(
    @Param('key') key: string,
    @Body() updateSettingDto: UpdateSettingDto,
    @Body('updatedByAdminId') updatedByAdminId: number
  ) {
    return this.settingService.update(key, updateSettingDto, updatedByAdminId);
  }

  @Delete(':key')
  remove(@Param('key') key: string) {
    return this.settingService.remove(key);
  }
}