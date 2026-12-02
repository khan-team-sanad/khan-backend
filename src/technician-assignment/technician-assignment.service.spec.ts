import { Test, TestingModule } from '@nestjs/testing';
import { TechnicianAssignmentService } from './technician-assignment.service.js';

describe('TechnicianAssignmentService', () => {
  let service: TechnicianAssignmentService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TechnicianAssignmentService],
    }).compile();

    service = module.get<TechnicianAssignmentService>(TechnicianAssignmentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
