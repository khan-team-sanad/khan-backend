import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateToolUnitDto } from './dto/create-tool-unit.dto.js';
import { UpdateToolUnitDto } from './dto/update-tool-unit.dto.js';
import { UpdateToolUnitStatusDto } from './dto/update-tool-unit-status.dto.js';
import { ToolUnitStatus } from '../../common/enums/toolUnit_status.js';
import { toolUnitWithToolSelect } from './admin-tool-units.select.js';
import { unitOwnership } from './unit-ownership.js';
import { ensureOwners } from './ensure-owners.js';

export interface UnitValidationInput {
  code: string;
  ownerId?: number | null;
  ownerCommissionRate?: number | null;
}

@Injectable()
export class AdminToolUnitsService {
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

    await ensureOwners(this.prisma, ownerIds);
  }

  async create(d: CreateToolUnitDto) {
    const tool = await this.prisma.tool.findUnique({
      where: { id: d.toolId },
    });

    if (!tool) {
      throw new NotFoundException(`الأداة رقم #${d.toolId} غير موجودة`);
    }

    const unit = { toolId: d.toolId, code: d.code, ...unitOwnership(d) };

    await this.validateUnitsData([unit]);

    return this.prisma.toolUnit.create({
      data: unit,
      select: toolUnitWithToolSelect,
    });
  }

  // PATCH /admin/tool-units/:id/status
  // Manual status change (C83, C98): a return never moves a copy to MAINTENANCE or LOST by itself.
  // RENTED is set and cleared only by the booking flow.
  async updateStatus(id: number, d: UpdateToolUnitStatusDto) {
    const unit = await this.findOne(id);

    if (unit.status === ToolUnitStatus.RENTED) {
      throw new BadRequestException('لا يمكن تغيير حالة نسخة مؤجرة حالياً، يجب إرجاعها أولاً');
    }

    return this.prisma.toolUnit.update({
      where: { id },
      data: { status: d.status },
      select: toolUnitWithToolSelect,
    });
  }

  async findAll(toolId?: number) {
    return this.prisma.toolUnit.findMany({
      where: toolId ? { toolId } : undefined,
      select: toolUnitWithToolSelect,
      orderBy: { code: 'asc' },
    });
  }

  async findOne(id: number) {
    const toolUnit = await this.prisma.toolUnit.findUnique({
      where: { id },
      select: toolUnitWithToolSelect,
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

    if (d.code && d.code !== unit.code) {
      const existingCode = await this.prisma.toolUnit.findUnique({
        where: { code: d.code },
      });
      if (existingCode) {
        throw new ConflictException('كود النسخة مستخدم مسبقاً');
      }
    }

    const ownershipChanging = d.isOwnedByOwner !== undefined;
    if (ownershipChanging) {
      await this.validateUnitsData([
        {
          code: d.code ?? unit.code,
          ownerId: d.isOwnedByOwner ? d.ownerId : null,
          ownerCommissionRate: d.isOwnedByOwner ? d.ownerCommissionRate : null,
        },
      ], id);
    } else if (d.ownerCommissionRate !== undefined && !unit.owner) {
      throw new BadRequestException(
        'لا يمكن تحديد نسبة عمولة لنسخة مملوكة للشركة',
      );
    }

    const data = {
      ...(d.code !== undefined ? { code: d.code } : {}),
      ...(ownershipChanging
        ? unitOwnership({
            isOwnedByOwner: Boolean(d.isOwnedByOwner),
            ownerId: d.ownerId,
            ownerCommissionRate: d.ownerCommissionRate,
          })
        : d.ownerCommissionRate !== undefined
          ? { ownerCommissionRate: d.ownerCommissionRate }
          : {}),
    };

    return this.prisma.toolUnit.update({
      where: { id },
      data,
      select: toolUnitWithToolSelect,
    });
  }
}