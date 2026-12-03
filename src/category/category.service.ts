import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CACHE_MANAGER, Cache } from '@nestjs/cache-manager';
import { PrismaService } from '../prisma/prisma.service.js';
import { Category } from '../generated/prisma/client.js';
import { CategoryCacheKey } from './category-cache.js';

// Public (read-only). Admin logic lives in src/admin/categories.
// Results are cached in Redis; AdminCategoriesService clears the cache on every change.
@Injectable()
export class CategoryService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) { }

  async findAll() {
    const cached = await this.cache.get<Category[]>(CategoryCacheKey.all);
    if (cached) return cached;

    const categories = await this.prisma.category.findMany({
      orderBy: { name: 'asc' },
    });

    await this.cache.set(CategoryCacheKey.all, categories);
    return categories;
  }

  async findOne(id: number) {
    const cached = await this.cache.get<Category>(CategoryCacheKey.one(id));
    if (cached) return cached;

    const category = await this.prisma.category.findUnique({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException(`Category with ID #${id} not found`);
    }

    await this.cache.set(CategoryCacheKey.one(id), category);
    return category;
  }
}
