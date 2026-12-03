import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UpdateSettingDto } from './dto/update-setting.dto.js';
import { validateSettingValue } from '../../booking/booking-config.service.js';

@Injectable()
export class AdminSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAll() {
    return this.prisma.setting.findMany({
      orderBy: { key: 'asc' },
      include: {
        updatedByAdmin: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  }

  async getById(key: string) {
    const normalizedKey = key.trim().toUpperCase();

    const setting = await this.prisma.setting.findUnique({
      where: { key: normalizedKey },
      include: {
        updatedByAdmin: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (!setting) {
      throw new NotFoundException(`الإعداد (${normalizedKey}) غير موجود`);
    }

    return setting;
  }

  async update(key: string, dto: UpdateSettingDto, adminId: number) {
    const normalizedKey = key.trim().toUpperCase();
    await this.getById(normalizedKey);
    validateSettingValue(normalizedKey, dto.value);

    return this.prisma.setting.update({
      where: { key: normalizedKey },
      data: {
        value: dto.value,
        updatedByAdminId: adminId,
      },
      include: {
        updatedByAdmin: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  }
}