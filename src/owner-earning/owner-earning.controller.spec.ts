import { Test, TestingModule } from '@nestjs/testing';
import { OwnerEarningController } from './owner-earning.controller.js';
import { OwnerEarningService } from './owner-earning.service.js';

describe('OwnerEarningController', () => {
  let controller: OwnerEarningController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OwnerEarningController],
      providers: [OwnerEarningService],
    }).compile();

    controller = module.get<OwnerEarningController>(OwnerEarningController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
