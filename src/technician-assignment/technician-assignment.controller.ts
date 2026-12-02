import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { TechnicianAssignmentService } from './technician-assignment.service.js';
import { CreateTechnicianAssignmentDto } from './dto/create-technician-assignment.dto.js';
import { UpdateTechnicianAssignmentDto } from './dto/update-technician-assignment.dto.js';
import { TechnicianAssignmentStatus } from '../common/enums/technician_assignment_status.js';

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

  @Get('technician/:technicianId')
  findByTechnician(@Param('technicianId') technicianId: string) {
    return this.technicianAssignmentService.findByTechnician(+technicianId);
  }

  @Get('booking/:bookingId')
  findByBooking(@Param('bookingId') bookingId: string) {
    return this.technicianAssignmentService.findByBooking(+bookingId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.technicianAssignmentService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateTechnicianAssignmentDto: UpdateTechnicianAssignmentDto) {
    return this.technicianAssignmentService.update(+id, updateTechnicianAssignmentDto);
  }

  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() body: { status: TechnicianAssignmentStatus }) {
    return this.technicianAssignmentService.updateStatus(+id, body.status);
  }

  @Post(':id/assign')
  assignTechnician(@Param('id') id: string, @Body() body: { technicianId: number }) {
    return this.technicianAssignmentService.assignTechnician(+id, body.technicianId);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.technicianAssignmentService.remove(+id);
  }
}