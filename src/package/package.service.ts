import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePackageDto, PackageToolItemDto } from './dto/create-package.dto.js';
import { UpdatePackageDto } from './dto/update-package.dto.js';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class PackageService {
  constructor(private readonly prisma: PrismaService) { }

  private readonly packageInclude = {
    packageTools: {
      include: {
        tool: {
          select: {
            id: true,
            name: true,
            availableUnits: true,
            isActive: true,
            images: {
              where: { isPrimary: true },
              take: 1,
            },
          },
        },
      },
    },
  };

  private deletePhysicalFile(imageUrl: string) {
    const cleanRelativePath = imageUrl.startsWith('/') ? imageUrl.slice(1) : imageUrl;
    const fullPath = path.join(process.cwd(), cleanRelativePath);

    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }

  private async validateTools(tools: PackageToolItemDto[]) {
    const toolIds = tools.map((t) => t.toolId);
    const uniqueIds = new Set(toolIds);

    if (uniqueIds.size !== toolIds.length) {
      throw new BadRequestException('لا يمكن تكرار نفس الأداة أكثر من مرة داخل الباقة');
    }

    const existingTools = await this.prisma.tool.findMany({
      where: { id: { in: toolIds } },
      select: { id: true },
    });

    if (existingTools.length !== toolIds.length) {
      throw new BadRequestException('واحدة أو أكثر من الأدوات المحددة غير موجودة');
    }
  }

  async create(dto: CreatePackageDto, imageUrl?: string) {
    const existing = await this.prisma.package.findUnique({
      where: { name: dto.name },
    });

    if (existing) {
      if (imageUrl) this.deletePhysicalFile(imageUrl);
      throw new ConflictException('يوجد باقة بنفس هذا الاسم مسبقاً');
    }

    try {
      await this.validateTools(dto.tools);
    } catch (error) {
      if (imageUrl) this.deletePhysicalFile(imageUrl);
      throw error;
    }

    return this.prisma.package.create({
      data: {
        name: dto.name,
        description: dto.description,
        imageUrl,
        hourlyPrice: dto.hourlyPrice,
        dailyPrice: dto.dailyPrice,
        packageTools: {
          create: dto.tools,
        },
      },
      include: this.packageInclude,
    });
  }

  async getAll(onlyActive = true) {
    return this.prisma.package.findMany({
      where: onlyActive ? { isActive: true } : undefined,
      orderBy: { createdAt: 'desc' },
      include: this.packageInclude,
    });
  }

  async getById(id: number) {
    const pkg = await this.prisma.package.findUnique({
      where: { id },
      include: this.packageInclude,
    });

    if (!pkg) {
      throw new NotFoundException(`الباقة ذات المعرّف (${id}) غير موجودة`);
    }

    return pkg;
  }

  async update(id: number, dto: UpdatePackageDto, newImageUrl?: string) {
    const currentPkg = await this.getById(id);

    if (dto.name && dto.name !== currentPkg.name) {
      const nameTaken = await this.prisma.package.findUnique({
        where: { name: dto.name },
      });

      if (nameTaken) {
        if (newImageUrl) this.deletePhysicalFile(newImageUrl);
        throw new ConflictException('يوجد باقة أخرى بنفس هذا الاسم');
      }
    }

    const updated = await this.prisma.package.update({
      where: { id },
      data: {
        ...dto,
        imageUrl: newImageUrl,
      },
      include: this.packageInclude,
    });

    if (newImageUrl && currentPkg.imageUrl) {
      this.deletePhysicalFile(currentPkg.imageUrl);
    }

    return updated;
  }

  async toggleActive(id: number) {
    const pkg = await this.getById(id);

    return this.prisma.package.update({
      where: { id },
      data: { isActive: !pkg.isActive },
      include: this.packageInclude,
    });
  }

  async addToolToPackage(packageId: number, dto: PackageToolItemDto) {
    await this.getById(packageId);

    const tool = await this.prisma.tool.findUnique({
      where: { id: dto.toolId },
    });
    if (!tool) {
      throw new NotFoundException(`الأداة ذات المعرّف (${dto.toolId}) غير موجودة`);
    }

    await this.prisma.packageTool.upsert({
      where: {
        packageId_toolId: { packageId, toolId: dto.toolId },
      },
      update: {
        quantity: dto.quantity ?? 1,
      },
      create: {
        packageId,
        toolId: dto.toolId,
        quantity: dto.quantity ?? 1,
      },
    });

    return this.getById(packageId);
  }

  async removeToolFromPackage(packageId: number, toolId: number) {
    const pkg = await this.getById(packageId);

    const existsInPackage = pkg.packageTools.some((pt) => pt.toolId === toolId);
    if (!existsInPackage) {
      throw new NotFoundException('هذه الأداة غير موجودة داخل الباقة');
    }

    if (pkg.packageTools.length <= 1) {
      throw new BadRequestException(
        'لا يمكن حذف آخر أداة؛ يجب أن تحتوي الباقة على أداة واحدة على الأقل',
      );
    }

    await this.prisma.packageTool.delete({
      where: {
        packageId_toolId: { packageId, toolId },
      },
    });

    return this.getById(packageId);
  }
}