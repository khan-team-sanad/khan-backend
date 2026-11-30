import { Test, TestingModule } from '@nestjs/testing';
import { ToolImageController } from './tool-image.controller.js';
import { ToolImageService } from './tool-image.service.js';

describe('ToolImageController', () => {
  let controller: ToolImageController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ToolImageController],
      providers: [ToolImageService],
    }).compile();

    controller = module.get<ToolImageController>(ToolImageController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
