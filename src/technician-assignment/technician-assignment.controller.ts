import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { TechnicianAssignmentService } from './technician-assignment.service.js';
import { CreateTechnicianAssignmentDto } from './dto/create-technician-assignment.dto.js';
import { UpdateTechnicianAssignmentDto } from './dto/update-technician-assignment.dto.js';

@Controller('technician-assignment')
export class TechnicianAssignmentController {
  constructor(private readonly technicianAssignmentService: TechnicianAssignmentService) {}

  @Post()
  create(@Body() createTechnicianAssignmentDto: CreateTechnicianAssignmentDto) {
    return this.technicianAssignmentService.create(createTechnicianAssignmentDto);
  }

  @Get()
  findAll() {
    return this.technicianAssignmentService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.technicianAssignmentService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateTechnicianAssignmentDto: UpdateTechnicianAssignmentDto) {
    return this.technicianAssignmentService.update(+id, updateTechnicianAssignmentDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.technicianAssignmentService.remove(+id);
  }
}
