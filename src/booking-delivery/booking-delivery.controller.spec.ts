import { Test, TestingModule } from '@nestjs/testing';
import { BookingDeliveryController } from './booking-delivery.controller.js';
import { BookingDeliveryService } from './booking-delivery.service.js';

describe('BookingDeliveryController', () => {
  let controller: BookingDeliveryController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BookingDeliveryController],
      providers: [BookingDeliveryService],
    }).compile();

    controller = module.get<BookingDeliveryController>(BookingDeliveryController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
