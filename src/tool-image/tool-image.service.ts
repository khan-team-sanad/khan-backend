import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateToolImageDto } from './dto/create-tool-image.dto.js';
import { UpdateToolImageDto } from './dto/update-tool-image.dto.js';

@Injectable()
export class ToolImageService {
  constructor(private readonly prisma: PrismaService) {}

  async create(d: CreateToolImageDto) {
    try {
      // If this is set as primary, unset other primary images for this tool
      if (d.isPrimary) {
        await this.prisma.toolImage.updateMany({
          where: { toolId: d.toolId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      return await this.prisma.toolImage.create({
        data: d,
        include: { tool: true },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('الصورة موجودة مسبقاً');
      }
      throw e;
    }
  }

  async findOne(id: number) {
    const image = await this.prisma.toolImage.findUnique({
      where: { id },
      include: { tool: true },
    });

    if (!image) {
      throw new NotFoundException(`ToolImage with ID #${id} not found`);
    }

    return image;
  }

  async findByTool(toolId: number) {
    return this.prisma.toolImage.findMany({
      where: { toolId },
      orderBy: { isPrimary: 'desc' },
    });
  }

  async update(id: number, d: UpdateToolImageDto) {
    await this.findOne(id);

    try {
      // If setting as primary, unset others
      if (d.isPrimary) {
        const image = await this.findOne(id);
        await this.prisma.toolImage.updateMany({
          where: { toolId: image.toolId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      return await this.prisma.toolImage.update({
        where: { id },
        data: { ...d },
        include: { tool: true },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('الصورة موجودة مسبقاً');
      }
      throw e;
    }
  }

  async setPrimary(id: number) {
    const image = await this.findOne(id);

    await this.prisma.toolImage.updateMany({
      where: { toolId: image.toolId, isPrimary: true },
      data: { isPrimary: false },
    });

    return this.prisma.toolImage.update({
      where: { id },
      data: { isPrimary: true },
      include: { tool: true },
    });
  }

  async remove(id: number) {
    const image = await this.findOne(id);
    const wasPrimary = image.isPrimary;
    const toolId = image.toolId;

    await this.prisma.toolImage.delete({ where: { id } });

    // If deleted image was primary, set the next image as primary
    if (wasPrimary) {
      const nextImage = await this.prisma.toolImage.findFirst({
        where: { toolId },
        orderBy: { createdAt: 'asc' },
      });

      if (nextImage) {
        await this.prisma.toolImage.update({
          where: { id: nextImage.id },
          data: { isPrimary: true },
        });
      }
    }

    return { message: 'تم حذف الصورة بنجاح' };
  }
}