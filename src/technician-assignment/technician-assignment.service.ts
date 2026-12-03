import { Injectable } from '@nestjs/common';
import { CreateTechnicianAssignmentDto } from './dto/create-technician-assignment.dto.js';
import { UpdateTechnicianAssignmentDto } from './dto/update-technician-assignment.dto.js';

@Injectable()
export class TechnicianAssignmentService {
  create(createTechnicianAssignmentDto: CreateTechnicianAssignmentDto) {
    return 'This action adds a new technicianAssignment';
  }

  findAll() {
    return `This action returns all technicianAssignment`;
  }

  findOne(id: number) {
    return `This action returns a #${id} technicianAssignment`;
  }

  update(id: number, updateTechnicianAssignmentDto: UpdateTechnicianAssignmentDto) {
    return `This action updates a #${id} technicianAssignment`;
  }

  remove(id: number) {
    return `This action removes a #${id} technicianAssignment`;
  }
}
