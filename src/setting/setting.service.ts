import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateSettingDto } from './dto/create-setting.dto.js';
import { UpdateSettingDto } from './dto/update-setting.dto.js';

@Injectable()
export class SettingService {
  constructor(private readonly prisma: PrismaService) {}

  // GET ALL - GET /setting
  async findAll() {
    return this.prisma.setting.findMany({
      include: { updatedByAdmin: true },
      orderBy: { key: 'asc' },
    });
  }

  // GET BY KEY - GET /setting/:key
  async findOne(key: string) {
    const setting = await this.prisma.setting.findUnique({
      where: { key },
      include: { updatedByAdmin: true },
    });

    if (!setting) {
      throw new NotFoundException(`Setting with key '${key}' not found`);
    }

    return setting;
  }

  // GET MULTIPLE BY KEYS - POST /setting/batch
  async findMany(keys: string[]) {
    return this.prisma.setting.findMany({
      where: { key: { in: keys } },
      include: { updatedByAdmin: true },
    });
  }

  // UPDATE - PATCH /setting/:key
  async update(key: string, d: UpdateSettingDto, updatedByAdminId: number) {
    const setting = await this.findOne(key);

    // Validate admin exists
    const admin = await this.prisma.user.findUnique({ where: { id: updatedByAdminId } });
    if (!admin) {
      throw new NotFoundException('المسجل غير موجود');
    }

    return this.prisma.setting.update({
      where: { key },
      data: {
        value: d.value,
        updatedByAdminId,
      },
      include: { updatedByAdmin: true },
    });
  }

  // UPSERT (create or update) - POST /setting
  async upsert(d: CreateSettingDto, updatedByAdminId: number) {
    // Validate admin exists
    const admin = await this.prisma.user.findUnique({ where: { id: updatedByAdminId } });
    if (!admin) {
      throw new NotFoundException('المسجل غير موجود');
    }

    return this.prisma.setting.upsert({
      where: { key: d.key },
      create: {
        key: d.key,
        value: d.value,
        updatedByAdminId,
      },
      update: {
        value: d.value,
        updatedByAdminId,
      },
      include: { updatedByAdmin: true },
    });
  }

  // DELETE - DELETE /setting/:key
  async remove(key: string) {
    await this.findOne(key);

    return this.prisma.setting.delete({ where: { key } });
  }
}