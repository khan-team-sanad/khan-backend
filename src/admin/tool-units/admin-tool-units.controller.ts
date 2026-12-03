import { Body, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { AdminController } from '../common/admin-controller.decorator.js';
import { AdminToolUnitsService } from './admin-tool-units.service.js';
import { CreateToolUnitDto } from './dto/create-tool-unit.dto.js';
import { UpdateToolUnitDto } from './dto/update-tool-unit.dto.js';
import { UpdateToolUnitStatusDto } from './dto/update-tool-unit-status.dto.js';

@AdminController('tool-units')
export class AdminToolUnitsController {
  constructor(private readonly toolUnitsService: AdminToolUnitsService) {}

  @Post()
  create(@Body() createToolUnitDto: CreateToolUnitDto) {
    return this.toolUnitsService.create(createToolUnitDto);
  }

  @Get()
  findAll(@Query('toolId') toolId?: string) {
    return this.toolUnitsService.findAll(toolId ? Number(toolId) : undefined);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.toolUnitsService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateToolUnitDto: UpdateToolUnitDto,
  ) {
    return this.toolUnitsService.update(id, updateToolUnitDto);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateToolUnitStatusDto,
  ) {
    return this.toolUnitsService.updateStatus(id, dto);
  }
}
