import { Test, TestingModule } from '@nestjs/testing';
import { TechnicianAssignmentController } from './technician-assignment.controller.js';
import { TechnicianAssignmentService } from './technician-assignment.service.js';

describe('TechnicianAssignmentController', () => {
  let controller: TechnicianAssignmentController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TechnicianAssignmentController],
      providers: [TechnicianAssignmentService],
    }).compile();

    controller = module.get<TechnicianAssignmentController>(TechnicianAssignmentController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
