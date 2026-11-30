import { Test, TestingModule } from '@nestjs/testing';
import { ToolUnitService } from './tool-unit.service.js';

describe('ToolUnitService', () => {
  let service: ToolUnitService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ToolUnitService],
    }).compile();

    service = module.get<ToolUnitService>(ToolUnitService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
