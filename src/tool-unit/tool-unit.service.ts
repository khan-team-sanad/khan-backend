import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateToolUnitDto } from './dto/create-tool-unit.dto.js';
import { UpdateToolUnitDto } from './dto/update-tool-unit.dto.js';
import { ToolUnitStatus } from '../common/enums/toolUnit_status.js';

@Injectable()
export class ToolUnitService {
  constructor(private readonly prisma: PrismaService) {}

  async create(d: CreateToolUnitDto) {
    try {
      return await this.prisma.toolUnit.create({
        data: d,
        include: { tool: true, owner: true },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('وحدة الأداة موجودة مسبقاً');
      }
      throw e;
    }
  }

  async findAll() {
    return this.prisma.toolUnit.findMany({
      include: { tool: true, owner: true },
      orderBy: { code: 'asc' },
    });
  }

  async findOne(id: number) {
    const toolUnit = await this.prisma.toolUnit.findUnique({
      where: { id },
      include: { tool: true, owner: true, bookingItems: true },
    });

    if (!toolUnit) {
      throw new NotFoundException(`ToolUnit with ID #${id} not found`);
    }

    return toolUnit;
  }

  async update(id: number, d: UpdateToolUnitDto) {
    await this.findOne(id);

    try {
      return await this.prisma.toolUnit.update({
        where: { id },
        data: { ...d },
        include: { tool: true, owner: true },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('وحدة الأداة موجودة مسبقاً');
      }
      throw e;
    }
  }

  async updateStatus(id: number, status: ToolUnitStatus) {
    await this.findOne(id);

    return this.prisma.toolUnit.update({
      where: { id },
      data: { status },
      include: { tool: true, owner: true },
    });
  }

  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.toolUnit.delete({
      where: { id },
    });
  }
}