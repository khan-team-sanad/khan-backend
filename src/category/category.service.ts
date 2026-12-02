import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

// Public (read-only). Admin logic lives in src/admin/categories.
@Injectable()
export class CategoryService {
  constructor(private readonly prisma: PrismaService) { }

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
}
