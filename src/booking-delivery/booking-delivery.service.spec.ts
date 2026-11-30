import { Test, TestingModule } from '@nestjs/testing';
import { BookingDeliveryService } from './booking-delivery.service.js';

describe('BookingDeliveryService', () => {
  let service: BookingDeliveryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [BookingDeliveryService],
    }).compile();

    service = module.get<BookingDeliveryService>(BookingDeliveryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
