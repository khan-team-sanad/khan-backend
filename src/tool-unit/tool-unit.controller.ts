import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { ToolUnitService } from './tool-unit.service.js';
import { CreateToolUnitDto } from './dto/create-tool-unit.dto.js';
import { UpdateToolUnitDto } from './dto/update-tool-unit.dto.js';
import { ToolUnitStatus } from '../common/enums/toolUnit_status.js';

@Controller('tool-unit')
export class ToolUnitController {
  constructor(private readonly toolUnitService: ToolUnitService) {}

  @Post()
  create(@Body() createToolUnitDto: CreateToolUnitDto) {
    return this.toolUnitService.create(createToolUnitDto);
  }

  @Get()
  findAll() {
    return this.toolUnitService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.toolUnitService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateToolUnitDto: UpdateToolUnitDto) {
    return this.toolUnitService.update(+id, updateToolUnitDto);
  }

  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() body: { status: ToolUnitStatus }) {
    return this.toolUnitService.updateStatus(+id, body.status);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.toolUnitService.remove(+id);
  }
}