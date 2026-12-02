import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateToolDto } from './dto/create-tool.dto.js';
import { UpdateToolDto } from './dto/update-tool.dto.js';
import { AdminFilterToolDto } from './dto/admin-filter.dto.js';
import * as fs from 'fs';
import * as path from 'path';
import { FilterToolDto } from './dto/filter-tool.dto.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  toolAdminDetailSelect,
  toolAdminListSelect,
  toolDetailSelect,
  toolListSelect,
} from './tool.select.js';
@Injectable()
export class ToolService {
  constructor(private readonly prisma: PrismaService) { }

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
    if (d.units.length !== d.availableUnits) {
      throw new BadRequestException(
        `عدد النسخ المدخلة (${d.units.length}) لا يطابق عدد النسخ المتاحة المحدد (${d.availableUnits})`,
      );
    }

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
          .map((u) => u.ownerId)
          .filter((id): id is number => id !== undefined),
      ),
    ];

    if (ownerIds.length > 0) {
      const ownersCount = await this.prisma.user.count({
        where: { id: { in: ownerIds }, role: EnumRoles.OWNER },
      });
      if (ownersCount !== ownerIds.length) {
        throw new BadRequestException(
          'أحد المالكين المحددين غير موجود أو لا يملك صلاحية مالك',
        );
      }
    }
  }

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
            create: units,
          },
        },
        select: toolAdminDetailSelect,
      });
    } catch (error) {
      this.deletePhysicalFile(imageUrl);
      throw error;
    }
  }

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

  private async paginateTools<S extends Prisma.ToolSelect>(
    where: Prisma.ToolWhereInput,
    page: number,
    limit: number,
    select: S,
  ) {
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.prisma.tool.findMany({
        where,
        skip,
        take: limit,
        select,
        orderBy: { name: 'asc' },
      }),
      this.prisma.tool.count({ where }),
    ]);

    return {
      items,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findAll(q: FilterToolDto) {
    const where: any = {
      isActive: true,
    };

    if (q.categoryId) {
      where.categoryId = q.categoryId;
    }

    if (q.search) {
      where.name = {
        contains: q.search,
        mode: 'insensitive',
      };
    }

    return this.paginateTools(where, q.page, q.limit, toolListSelect);
  }

  // GET /tools/admin
  async findAllForAdmin(q: AdminFilterToolDto) {
    const where: any = {};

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

    return this.paginateTools(where, q.page, q.limit, toolAdminListSelect);
  }

  // GET BY ID - GET /tools/admin/:id
  async findOneForAdmin(id: number) {
    const tool = await this.prisma.tool.findUnique({
      where: { id },
      select: toolAdminDetailSelect,
    });

    if (!tool) {
      throw new NotFoundException(`الأداة رقم #${id} غير موجودة`);
    }

    return tool;
  }

  // GET /tools/:id (للمستخدمين والزوار)
  async findOne(id: number) {
    const tool = await this.prisma.tool.findFirst({
      where: { id, isActive: true },
      select: toolDetailSelect,
    });

    if (!tool) {
      throw new NotFoundException(`الأداة رقم #${id} غير موجودة`);
    }

    return tool;
  }



  // UPDATE - PATCH /tools/:id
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



  // TOGGLE ACTIVE - PATCH /tools/:id/toggle-active
  async toggleActive(id: number) {
    const tool = await this.findToolOrFail(id);

    return this.prisma.tool.update({
      where: { id },
      data: { isActive: !tool.isActive },
      select: { id: true, isActive: true },
    });
  }
}