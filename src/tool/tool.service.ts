import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { FilterToolDto } from './dto/filter-tool.dto.js';
import { Prisma } from '../generated/prisma/client.js';
import { toolDetailSelect, toolListSelect } from './tool.select.js';
import { getToolsAvailability } from './tool-availability.js';

// Public catalog (read-only). Admin logic lives in src/admin/tools.
@Injectable()
export class ToolService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) { }

  // GET /tools
  async findAll(q: FilterToolDto) {
    const where: Prisma.ToolWhereInput = {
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

    const skip = (q.page - 1) * q.limit;

    const [items, total] = await Promise.all([
      this.prisma.tool.findMany({
        where,
        skip,
        take: q.limit,
        select: toolListSelect,
        orderBy: { name: 'asc' },
      }),
      this.prisma.tool.count({ where }),
    ]);

    const availability = await getToolsAvailability(this.prisma, items.map((t) => t.id));

    return {
      items: items.map((t) => ({ ...t, ...availability.get(t.id)! })),
      total,
      totalPages: Math.ceil(total / q.limit),
    };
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

    const availability = await getToolsAvailability(this.prisma, [tool.id]);
    return {
      ...tool,
      ...availability.get(tool.id)!,
      // C7: technical advice happens off the platform, on the company's approved technician number.
      consultationPhone: this.config.get<string>('TECHNICAL_CONSULTATION_PHONE') ?? null,
    };
  }
}
