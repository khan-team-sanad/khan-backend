import { Test, TestingModule } from '@nestjs/testing';
import { ToolUnitController } from './tool-unit.controller.js';
import { ToolUnitService } from './tool-unit.service.js';

describe('ToolUnitController', () => {
  let controller: ToolUnitController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ToolUnitController],
      providers: [ToolUnitService],
    }).compile();

    controller = module.get<ToolUnitController>(ToolUnitController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
