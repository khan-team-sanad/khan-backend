import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { packagePublicSelect } from './package.select.js';

// Public (read-only, active packages only). Admin logic lives in src/admin/packages.
@Injectable()
export class PackageService {
  constructor(private readonly prisma: PrismaService) { }

  // GET /packages
  async getAll() {
    return this.prisma.package.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
      select: packagePublicSelect,
    });
  }

  // GET /packages/:id
  async getById(id: number) {
    const pkg = await this.prisma.package.findFirst({
      where: { id, isActive: true },
      select: packagePublicSelect,
    });

    if (!pkg) {
      throw new NotFoundException(`الباقة ذات المعرّف (${id}) غير موجودة`);
    }

    return pkg;
  }
}
