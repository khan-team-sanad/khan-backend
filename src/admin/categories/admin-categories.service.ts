import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Injectable()
export class AdminCategoriesService {
  constructor(private readonly prisma: PrismaService) { }

  async create(d: CreateCategoryDto) {
    const existing = await this.prisma.category.findUnique({
      where: { name: d.name },
    });

    if (existing) {
      throw new ConflictException('الفئة موجودة مسبقاً');
    }

    return await this.prisma.category.create({
      data: d,
    });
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

    return await this.prisma.category.update({
      where: { id },
      data: d,
    });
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

    return {
      message: 'Deleted successfully',
    };
  }
}
