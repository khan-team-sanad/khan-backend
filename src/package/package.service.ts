import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePackageDto } from './dto/create-package.dto.js';
import { UpdatePackageDto } from './dto/update-package.dto.js';

@Injectable()
export class PackageService {
  constructor(private readonly prisma: PrismaService) {}

  // CREATE - POST /package
  async create(d: CreatePackageDto) {
    const { tools, ...data } = d;
    try {
      return await this.prisma.package.create({
        data: {
          ...data,
          packageTools: tools
            ? {
                create: tools.map((t) => ({
                  toolId: t.toolId,
                  quantity: t.quantity,
                })),
              }
            : undefined,
        },
        include: { packageTools: { include: { tool: true } } },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('الباقة موجودة مسبقاً');
      }
      throw e;
    }
  }

  // GET ALL - GET /package
  async findAll() {
    return this.prisma.package.findMany({
      include: { packageTools: { include: { tool: true } } },
      orderBy: { name: 'asc' },
    });
  }

  // GET BY ID - GET /package/:id
  async findOne(id: number) {
    const pkg = await this.prisma.package.findUnique({
      where: { id },
      include: { packageTools: { include: { tool: true } }, bookingPackages: true },
    });

    if (!pkg) {
      throw new NotFoundException(`Package with ID #${id} not found`);
    }

    return pkg;
  }

  // UPDATE - PATCH /package/:id
  async update(id: number, d: UpdatePackageDto) {
    await this.findOne(id);

    const { tools, ...data } = d;
    try {
      return await this.prisma.package.update({
        where: { id },
        data: {
          ...data,
          packageTools: tools
            ? {
                deleteMany: {},
                create: tools.map((t) => ({
                  toolId: t.toolId,
                  quantity: t.quantity,
                })),
              }
            : undefined,
        },
        include: { packageTools: { include: { tool: true } } },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('الباقة موجودة مسبقاً');
      }
      throw e;
    }
  }

  // TOGGLE ACTIVE - PATCH /package/:id/toggle-active
  // NOTE: Requires adding `isActive Boolean @default(true)` to Package model in schema.prisma
  async toggleActive(id: number) {
    const pkg = await this.findOne(id);

    return this.prisma.package.update({
      where: { id },
      data: { isActive: !pkg.isActive },
      include: { packageTools: { include: { tool: true } } },
    });
  }

  // DELETE - DELETE /package/:id
  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.package.delete({
      where: { id },
    });
  }
}