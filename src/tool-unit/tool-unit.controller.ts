import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { ToolUnitService } from './tool-unit.service.js';
import { CreateToolUnitDto } from './dto/create-tool-unit.dto.js';
import { UpdateToolUnitDto } from './dto/update-tool-unit.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/guards.roles.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(EnumRoles.ADMIN)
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
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.toolUnitService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateToolUnitDto: UpdateToolUnitDto,
  ) {
    return this.toolUnitService.update(id, updateToolUnitDto);
  }

}