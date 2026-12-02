import { Module } from '@nestjs/common';
import { TechnicianAssignmentService } from './technician-assignment.service.js';
import { TechnicianAssignmentController } from './technician-assignment.controller.js';

@Module({
  controllers: [TechnicianAssignmentController],
  providers: [TechnicianAssignmentService],
})
export class TechnicianAssignmentModule {}
