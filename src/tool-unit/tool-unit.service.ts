import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateToolUnitDto } from './dto/create-tool-unit.dto.js';
import { UpdateToolUnitDto } from './dto/update-tool-unit.dto.js';
import { ToolUnitStatus } from '../common/enums/toolUnit_status.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';

export interface UnitValidationInput {
  code: string;
  ownerId?: number | null;
  ownerCommissionRate?: number | null;
}

@Injectable()
export class ToolUnitService {
  constructor(private readonly prisma: PrismaService) { }

  async validateUnitsData(units: UnitValidationInput[], excludeUnitId?: number) {
    for (const unit of units) {
      if (
        unit.ownerCommissionRate !== undefined &&
        unit.ownerCommissionRate !== null &&
        !unit.ownerId
      ) {
        throw new BadRequestException(
          'لا يمكن تحديد نسبة عمولة بدون تحديد صاحب الأداة',
        );
      }
    }

    const codes = units.map((u) => u.code);
    if (new Set(codes).size !== codes.length) {
      throw new BadRequestException('يوجد تكرار في أكواد النسخ المدخلة');
    }

    const existingUnitsCount = await this.prisma.toolUnit.count({
      where: {
        code: { in: codes },
        ...(excludeUnitId ? { id: { not: excludeUnitId } } : {}),
      },
    });

    if (existingUnitsCount > 0) {
      throw new ConflictException('أحد أكواد النسخ المدخلة مستخدم مسبقاً');
    }

    const ownerIds = [
      ...new Set(
        units
          .map((u) => u.ownerId)
          .filter((id): id is number => id !== undefined && id !== null),
      ),
    ];

    if (ownerIds.length > 0) {
      const ownersCount = await this.prisma.user.count({
        where: {
          id: { in: ownerIds },
          role: EnumRoles.OWNER,
        },
      });

      if (ownersCount !== ownerIds.length) {
        throw new BadRequestException(
          'أحد المالكين المحددين غير موجود أو لا يملك صلاحية مالك',
        );
      }
    }
  }

  async create(d: CreateToolUnitDto) {
    const tool = await this.prisma.tool.findUnique({
      where: { id: d.toolId },
    });

    if (!tool) {
      throw new NotFoundException(`الأداة رقم #${d.toolId} غير موجودة`);
    }

    await this.validateUnitsData([d]);

    const { toolId, ...unitData } = d;

    return this.prisma.$transaction(async (tx) => {
      await tx.tool.update({
        where: { id: toolId },
        data: { availableUnits: { increment: 1 } },
      });

      return tx.toolUnit.create({
        data: d,
        include: {
          owner: { select: { id: true, firstName: true, lastName: true, phone: true } },
        },
      });
    });


  }

  async findAll(toolId?: number) {
    return this.prisma.toolUnit.findMany({
      where: toolId ? { toolId } : undefined,
      include: {
        owner: { select: { id: true, firstName : true , lastName : true, phone: true } },
      }
    });
  }

  async findOne(id: number) {
    const toolUnit = await this.prisma.toolUnit.findUnique({
      where: { id },
      include: {
        tool: { select: { id: true, name: true } },
        owner: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
    });

    if (!toolUnit) {
      throw new NotFoundException(`نسخة الأداة رقم #${id} غير موجودة`);
    }

    return toolUnit;
  }

 async update(id: number, d: UpdateToolUnitDto) {
    const unit = await this.findOne(id);

    if (unit.status === ToolUnitStatus.RENTED) {
      throw new BadRequestException('لا يمكن تعديل بيانات نسخة مؤجرة حالياً');
    }

    if (d.ownerCommissionRate !== undefined && !unit.ownerId) {
      throw new BadRequestException(
        'لا يمكن تحديد نسبة عمولة لنسخة مملوكة للشركة',
      );
    }

    if (d.code && d.code !== unit.code) {
      const existingCode = await this.prisma.toolUnit.findUnique({
        where: { code: d.code },
      });
      if (existingCode) {
        throw new ConflictException('كود النسخة مستخدم مسبقاً');
      }
    }

    return this.prisma.toolUnit.update({
      where: { id },
      data: d,
      include: {
        owner: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
      },
    });
  }
}