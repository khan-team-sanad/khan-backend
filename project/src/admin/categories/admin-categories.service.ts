import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CACHE_MANAGER, Cache } from '@nestjs/cache-manager';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CategoryCacheKey } from '../../category/category-cache.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Injectable()
export class AdminCategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) { }

  // Called after every successful write so the public GET /categories endpoints never serve stale data.
  private async clearCache(id?: number) {
    await this.cache.mdel(id ? [CategoryCacheKey.all, CategoryCacheKey.one(id)] : [CategoryCacheKey.all]);
  }

  async create(d: CreateCategoryDto) {
    const existing = await this.prisma.category.findUnique({
      where: { name: d.name },
    });

    if (existing) {
      throw new ConflictException('الفئة موجودة مسبقاً');
    }

    const category = await this.prisma.category.create({
      data: d,
    });

    await this.clearCache();
    return category;
  }

  async findAll() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: number) {
    const category = await this.prisma.category.findUnique({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException(`Category with ID #${id} not found`);
    }

    return category;
  }

  async update(id: number, d: UpdateCategoryDto) {
    const category = await this.prisma.category.findUnique({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }

    if (d.name) {
      const existing = await this.prisma.category.findFirst({
        where: {
          name: d.name,
          id: { not: id },
        },
      });

      if (existing) {
        throw new ConflictException('الفئة موجودة مسبقاً');
      }
    }

    const updated = await this.prisma.category.update({
      where: { id },
      data: d,
    });

    await this.clearCache(id);
    return updated;
  }

  async remove(id: number) {
    await this.findOne(id);

    const toolsCount = await this.prisma.tool.count({
      where: { categoryId: id },
    });

    if (toolsCount > 0) {
      throw new ConflictException('لا يمكن حذف الفئة لوجود أدوات مرتبطة بها');
    }

    await this.prisma.category.delete({
      where: { id },
    });

    await this.clearCache(id);

    return {
      message: 'Deleted successfully',
    };
  }
}
