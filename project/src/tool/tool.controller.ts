import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ToolService } from './tool.service.js';
import { FilterToolDto } from './dto/filter-tool.dto.js';

// Public catalog (read-only). Admin endpoints live in src/admin/tools.
@Controller('tools')
export class ToolController {
  constructor(private readonly toolService: ToolService) { }

  @Get()
  findAll(@Query() query: FilterToolDto) {
    return this.toolService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.toolService.findOne(id);
  }
}
