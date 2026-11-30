import { Test, TestingModule } from '@nestjs/testing';
import { ToolImageService } from './tool-image.service.js';

describe('ToolImageService', () => {
  let service: ToolImageService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ToolImageService],
    }).compile();

    service = module.get<ToolImageService>(ToolImageService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
