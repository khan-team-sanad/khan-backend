import { Test, TestingModule } from '@nestjs/testing';
import { InspectionController } from './inspection.controller.js';
import { InspectionService } from './inspection.service.js';

describe('InspectionController', () => {
  let controller: InspectionController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InspectionController],
      providers: [InspectionService],
    }).compile();

    controller = module.get<InspectionController>(InspectionController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
