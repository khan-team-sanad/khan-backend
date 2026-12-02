import { Test, TestingModule } from '@nestjs/testing';
import { OwnerEarningService } from './owner-earning.service.js';

describe('OwnerEarningService', () => {
  let service: OwnerEarningService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [OwnerEarningService],
    }).compile();

    service = module.get<OwnerEarningService>(OwnerEarningService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
