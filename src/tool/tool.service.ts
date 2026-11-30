import { ConflictException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateToolDto } from './dto/create-tool.dto.js';
import { UpdateToolDto } from './dto/update-tool.dto.js';
import { CreateToolImageDto } from '../tool-image/dto/create-tool-image.dto.js';

@Injectable()
export class ToolService {
  constructor(private readonly prisma: PrismaService) {}

  // CREATE - POST /tool
  async create(d: CreateToolDto) {
    try {
      return await this.prisma.tool.create({
        data: d,
        include: { category: true },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('الأداة موجودة مسبقاً');
      }
      throw e;
    }
  }

  // GET ALL - GET /tool
  async findAll() {
    return this.prisma.tool.findMany({
      include: { category: true, images: { orderBy: { isPrimary: 'desc' } } },
      orderBy: { name: 'asc' },
    });
  }

  // GET BY ID - GET /tool/:id
  async findOne(id: number) {
    const tool = await this.prisma.tool.findUnique({
      where: { id },
      include: {
        category: true,
        units: { include: { owner: true } },
        images: { orderBy: { isPrimary: 'desc' } },
        packageTools: { include: { package: true } },
      },
    });

    if (!tool) {
      throw new NotFoundException(`Tool with ID #${id} not found`);
    }

    return tool;
  }

  // UPDATE - PATCH /tool/:id
  async update(id: number, d: UpdateToolDto) {
    await this.findOne(id);

    try {
      return await this.prisma.tool.update({
        where: { id },
        data: { ...d },
        include: { category: true, images: { orderBy: { isPrimary: 'desc' } } },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('الأداة موجودة مسبقاً');
      }
      throw e;
    }
  }

  // TOGGLE ACTIVE - PATCH /tool/:id/toggle-active
  async toggleActive(id: number) {
    const tool = await this.findOne(id);

    return this.prisma.tool.update({
      where: { id },
      data: { isActive: !tool.isActive },
      include: { category: true, images: { orderBy: { isPrimary: 'desc' } } },
    });
  }

  // ADD IMAGE - POST /tool/:id/images
  async addImage(toolId: number, d: CreateToolImageDto) {
    await this.findOne(toolId);

    // If this is set as primary, unset other primary images for this tool
    if (d.isPrimary) {
      await this.prisma.toolImage.updateMany({
        where: { toolId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    return this.prisma.toolImage.create({
      data: { ...d, toolId },
    });
  }

  // DELETE IMAGE - DELETE /tool/:toolId/images/:imageId
  async deleteImage(toolId: number, imageId: number) {
    await this.findOne(toolId);

    const image = await this.prisma.toolImage.findUnique({
      where: { id: imageId },
    });

    if (!image || image.toolId !== toolId) {
      throw new NotFoundException('الصورة غير موجودة');
    }

    const wasPrimary = image.isPrimary;

    await this.prisma.toolImage.delete({ where: { id: imageId } });

    // If deleted image was primary, set the next image as primary (if any)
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

  // SET PRIMARY IMAGE - PATCH /tool/:toolId/images/:imageId/set-primary
  async setPrimaryImage(toolId: number, imageId: number) {
    await this.findOne(toolId);

    const image = await this.prisma.toolImage.findUnique({
      where: { id: imageId },
    });

    if (!image || image.toolId !== toolId) {
      throw new NotFoundException('الصورة غير موجودة');
    }

    // Unset all other primary images for this tool
    await this.prisma.toolImage.updateMany({
      where: { toolId, isPrimary: true },
      data: { isPrimary: false },
    });

    // Set this image as primary
    return this.prisma.toolImage.update({
      where: { id: imageId },
      data: { isPrimary: true },
    });
  }

  // DELETE - DELETE /tool/:id
  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.tool.delete({
      where: { id },
    });
  }
}