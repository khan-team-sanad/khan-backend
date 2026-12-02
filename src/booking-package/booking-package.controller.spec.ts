import { Test, TestingModule } from '@nestjs/testing';
import { BookingPackageController } from './booking-package.controller.js';
import { BookingPackageService } from './booking-package.service.js';

describe('BookingPackageController', () => {
  let controller: BookingPackageController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BookingPackageController],
      providers: [BookingPackageService],
    }).compile();

    controller = module.get<BookingPackageController>(BookingPackageController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
