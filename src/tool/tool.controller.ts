import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { ToolService } from './tool.service.js';
import { CreateToolDto } from './dto/create-tool.dto.js';
import { UpdateToolDto } from './dto/update-tool.dto.js';
import { CreateToolImageDto } from '../tool-image/dto/create-tool-image.dto.js';

@Controller('tool')
export class ToolController {
  constructor(private readonly toolService: ToolService) {}

  @Post()
  create(@Body() createToolDto: CreateToolDto) {
    return this.toolService.create(createToolDto);
  }

  @Get()
  findAll() {
    return this.toolService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.toolService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateToolDto: UpdateToolDto) {
    return this.toolService.update(+id, updateToolDto);
  }

  @Patch(':id/toggle-active')
  toggleActive(@Param('id') id: string) {
    return this.toolService.toggleActive(+id);
  }

  @Post(':id/images')
  addImage(@Param('id') id: string, @Body() createToolImageDto: CreateToolImageDto) {
    return this.toolService.addImage(+id, createToolImageDto);
  }

  @Delete(':toolId/images/:imageId')
  deleteImage(@Param('toolId') toolId: string, @Param('imageId') imageId: string) {
    return this.toolService.deleteImage(+toolId, +imageId);
  }

  @Patch(':toolId/images/:imageId/set-primary')
  setPrimaryImage(@Param('toolId') toolId: string, @Param('imageId') imageId: string) {
    return this.toolService.setPrimaryImage(+toolId, +imageId);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.toolService.remove(+id);
  }
}