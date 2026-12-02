import { Body, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { AdminController } from '../common/admin-controller.decorator.js';
import { AdminToolUnitsService } from './admin-tool-units.service.js';
import { CreateToolUnitDto } from './dto/create-tool-unit.dto.js';
import { UpdateToolUnitDto } from './dto/update-tool-unit.dto.js';

@AdminController('tool-units')
export class AdminToolUnitsController {
  constructor(private readonly toolUnitsService: AdminToolUnitsService) {}

  @Post()
  create(@Body() createToolUnitDto: CreateToolUnitDto) {
    return this.toolUnitsService.create(createToolUnitDto);
  }

  @Get()
  findAll() {
    return this.toolUnitsService.findAll();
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
}
