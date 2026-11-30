import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { ToolImageService } from './tool-image.service.js';
import { CreateToolImageDto } from './dto/create-tool-image.dto.js';
import { UpdateToolImageDto } from './dto/update-tool-image.dto.js';

@Controller('tool-image')
export class ToolImageController {
  constructor(private readonly toolImageService: ToolImageService) {}

  @Post()
  create(@Body() createToolImageDto: CreateToolImageDto) {
    return this.toolImageService.create(createToolImageDto);
  }

  @Get()
  findAll() {
    return this.toolImageService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.toolImageService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateToolImageDto: UpdateToolImageDto) {
    return this.toolImageService.update(+id, updateToolImageDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.toolImageService.remove(+id);
  }
}
