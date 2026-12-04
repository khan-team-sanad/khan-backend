import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { toDataURL } from 'qrcode';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateToolDto } from './dto/create-tool.dto.js';
import { UpdateToolDto } from './dto/update-tool.dto.js';
import { AdminFilterToolDto } from './dto/admin-filter-tool.dto.js';
import * as fs from 'fs';
import * as path from 'path';
import { Prisma } from '../../generated/prisma/client.js';
import { toolAdminDetailSelect, toolAdminListSelect } from './admin-tools.select.js';
import { unitOwnership } from '../tool-units/unit-ownership.js';
import { ensureOwners } from '../tool-units/ensure-owners.js';

@Injectable()
export class AdminToolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) { }

  // Internal existence check: only the fields the service itself needs.
  private async findToolOrFail(id: number) {
    const tool = await this.prisma.tool.findUnique({
      where: { id },
      select: { id: true, isActive: true, safetyVideoUrl: true },
    });

    if (!tool) {
      throw new NotFoundException(`الأداة رقم #${id} غير موجودة`);
    }

    return tool;
  }

  private deletePhysicalFile(imageUrl: string) {
    const cleanRelativePath = imageUrl.startsWith('/') ? imageUrl.slice(1) : imageUrl;
    const fullPath = path.join(process.cwd(), cleanRelativePath);

    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }

  private async validateCreate(d: CreateToolDto) {
    const category = await this.prisma.category.findUnique({
      where: { id: d.categoryId },
    });
    if (!category) {
      throw new NotFoundException(`الفئة رقم #${d.categoryId} غير موجودة`);
    }

    const existingTool = await this.prisma.tool.findFirst({
      where: { name: d.name },
    });
    if (existingTool) {
      throw new ConflictException('الأداة موجودة مسبقاً');
    }

    const codes = d.units.map((u) => u.code);
    if (new Set(codes).size !== codes.length) {
      throw new BadRequestException('يوجد تكرار في أكواد النسخ المدخلة');
    }

    const existingUnitsCount = await this.prisma.toolUnit.count({
      where: { code: { in: codes } },
    });
    if (existingUnitsCount > 0) {
      throw new ConflictException('أحد أكواد النسخ المدخلة مستخدم مسبقاً');
    }

    const ownerIds = [
      ...new Set(
        d.units
          .map((u) => unitOwnership(u).ownerId)
          .filter((id): id is number => id !== null),
      ),
    ];

    await ensureOwners(this.prisma, ownerIds);
  }

  // POST /admin/tools
  async create(d: CreateToolDto, imageUrl: string) {
    try {
      await this.validateCreate(d);

      const { units, ...toolData } = d;

      return await this.prisma.tool.create({
        data: {
          ...toolData,
          images: {
            create: { imageUrl, isPrimary: true },
          },
          units: {
            create: units.map((u) => ({ code: u.code, status: u.status, ...unitOwnership(u) })),
          },
        },
        select: toolAdminDetailSelect,
      });
    } catch (error) {
      this.deletePhysicalFile(imageUrl);
      throw error;
    }
  }

  // PATCH /admin/tools/:id/safety-video
  async uploadSafetyVideo(id: number, videoUrl: string) {
    try {
      const tool = await this.findToolOrFail(id);

      const updatedTool = await this.prisma.tool.update({
        where: { id },
        data: { safetyVideoUrl: videoUrl },
        select: {
          id: true,
          name: true,
          safetyVideoUrl: true,
        },
      });

      if (tool.safetyVideoUrl) {
        this.deletePhysicalFile(tool.safetyVideoUrl);
      }

      return updatedTool;
    } catch (error) {
      this.deletePhysicalFile(videoUrl);
      throw error;
    }
  }

  // GET /admin/tools/:id/safety-video-qr
  async getSafetyVideoQr(id: number) {
    const tool = await this.findToolOrFail(id);

    if (!tool.safetyVideoUrl) {
      throw new BadRequestException('لا يوجد فيديو سلامة مرفوع لهذه الأداة');
    }

    const safetyVideoUrl = this.toPublicUrl(tool.safetyVideoUrl);

    return {
      toolId: tool.id,
      safetyVideoUrl,
      qrCodeBase64: await toDataURL(safetyVideoUrl),
    };
  }

  // Stored paths are relative (uploads/...); a QR code needs a full URL a phone can open.
  private toPublicUrl(storedPath: string) {
    if (/^https?:\/\//.test(storedPath)) return storedPath;

    const baseUrl = this.config.getOrThrow<string>('PUBLIC_BASE_URL').replace(/\/+$/, '');
    return `${baseUrl}/${storedPath.replace(/^\/+/, '')}`;
  }

  // GET /admin/tools
  async findAll(q: AdminFilterToolDto) {
    const where: Prisma.ToolWhereInput = {};

    if (q.categoryId) {
      where.categoryId = q.categoryId;
    }

    if (q.search) {
      where.name = {
        contains: q.search,
        mode: 'insensitive',
      };
    }

    if (q.isActive !== undefined) {
      where.isActive = q.isActive;
    }

    const skip = (q.page - 1) * q.limit;

    const [items, total] = await Promise.all([
      this.prisma.tool.findMany({
        where,
        skip,
        take: q.limit,
        select: toolAdminListSelect,
        orderBy: { name: 'asc' },
      }),
      this.prisma.tool.count({ where }),
    ]);

    return {
      items,
      total,
      totalPages: Math.ceil(total / q.limit),
    };
  }

  // GET /admin/tools/:id
  async findOne(id: number) {
    const tool = await this.prisma.tool.findUnique({
      where: { id },
      select: toolAdminDetailSelect,
    });

    if (!tool) {
      throw new NotFoundException(`الأداة رقم #${id} غير موجودة`);
    }

    return tool;
  }

  // PATCH /admin/tools/:id
  async update(id: number, d: UpdateToolDto) {
    await this.findToolOrFail(id);

    if (d.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: d.categoryId },
      });

      if (!category) {
        throw new NotFoundException(`الفئة رقم #${d.categoryId} غير موجودة`);
      }
    }

    if (d.name) {
      const existingTool = await this.prisma.tool.findFirst({
        where: {
          name: d.name,
          id: { not: id },
        },
      });

      if (existingTool) {
        throw new ConflictException('اسم الأداة مستخدم مسبقاً');
      }
    }

    return this.prisma.tool.update({
      where: { id },
      data: d,
      select: toolAdminDetailSelect,
    });
  }

  // PATCH /admin/tools/:id/toggle-active
  async toggleActive(id: number) {
    const tool = await this.findToolOrFail(id);

    return this.prisma.tool.update({
      where: { id },
      data: { isActive: !tool.isActive },
      select: { id: true, isActive: true },
    });
  }

  // DELETE /admin/tools/:id
  async remove(id: number) {
    const tool = await this.prisma.tool.findUnique({
      where: { id },
      select: {
        id: true,
        safetyVideoUrl: true,
        images: { select: { imageUrl: true } },
        _count: { select: { bookingItems: true } },
      },
    });

    if (!tool) {
      throw new NotFoundException(`الأداة رقم #${id} غير موجودة`);
    }

    if (tool._count.bookingItems > 0) {
      throw new ConflictException(
        'لا يمكن حذف الأداة لوجود حجوزات مرتبطة بها. عطّلها من الكتالوج بدل الحذف.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.packageTool.deleteMany({ where: { toolId: id } });
      await tx.tool.delete({ where: { id } });
    });

    for (const image of tool.images) {
      this.deletePhysicalFile(image.imageUrl);
    }
    if (tool.safetyVideoUrl) {
      this.deletePhysicalFile(tool.safetyVideoUrl);
    }

    return { message: 'Deleted successfully' };
  }
}
