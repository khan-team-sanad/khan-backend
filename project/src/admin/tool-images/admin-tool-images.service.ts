import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import * as fs from 'fs';
import * as path from 'path';
import { toolImageSelect } from '../../common/selects/shared.select.js';

@Injectable()
export class AdminToolImagesService {
  constructor(private readonly prisma: PrismaService) {}

  private deletePhysicalFile(imageUrl: string) {
    const cleanRelativePath = imageUrl.startsWith('/')
      ? imageUrl.slice(1)
      : imageUrl;
    const fullPath = path.join(process.cwd(), cleanRelativePath);

    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }

  private cleanupUploadedFiles(files: Express.Multer.File[]) {
    for (const file of files) {
      this.deletePhysicalFile(`uploads/tools/images/${file.filename}`);
    }
  }

  async createMany(toolId: number, files: Express.Multer.File[]) {
    const tool = await this.prisma.tool.findUnique({
      where: { id: toolId },
      select: { id: true },
    });

    if (!tool) {
      this.cleanupUploadedFiles(files);
      throw new NotFoundException(`الأداة رقم #${toolId} غير موجودة`);
    }

    try {
      const imagesData = files.map((file) => ({
        toolId,
        imageUrl: `uploads/tools/images/${file.filename}`,
        isPrimary: false,
      }));

      await this.prisma.toolImage.createMany({
        data: imagesData,
      });

      return this.prisma.toolImage.findMany({
        where: { toolId },
        select: toolImageSelect,
        orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
      });
    } catch (e) {
      this.cleanupUploadedFiles(files);
      throw e;
    }
  }

  // Internal: toolId is needed by setPrimary, it is not sent to the front.
  private async findOne(id: number) {
    const image = await this.prisma.toolImage.findUnique({
      where: { id },
      select: { ...toolImageSelect, toolId: true },
    });

    if (!image) {
      throw new NotFoundException(`الصورة رقم #${id} غير موجودة`);
    }

    return image;
  }

  async setPrimary(id: number) {
    const image = await this.findOne(id);

    if (image.isPrimary) {
      const { toolId: _toolId, ...result } = image;
      return result;
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.toolImage.updateMany({
        where: { toolId: image.toolId, isPrimary: true },
        data: { isPrimary: false },
      });

      return tx.toolImage.update({
        where: { id },
        data: { isPrimary: true },
        select: toolImageSelect,
      });
    });
  }

  async remove(id: number) {
    const image = await this.findOne(id);

    if (image.isPrimary) {
      throw new BadRequestException(
        'لا يمكن حذف الصورة الرئيسية للأداة، يرجى تعيين صورة أخرى كرئيسية أولاً',
      );
    }

    await this.prisma.toolImage.delete({ where: { id } });
    this.deletePhysicalFile(image.imageUrl);

    return { message: 'تم حذف الصورة بنجاح' };
  }
}