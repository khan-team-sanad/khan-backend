import { Module } from '@nestjs/common';
import { BookingController } from './booking.controller.js';
import { BookingService } from './booking.service.js';
import { CartService } from './cart.service.js';
import { TechnicianRequestService } from './technician-request.service.js';
import { BookingConfigService } from './booking-config.service.js';

@Module({
  controllers: [BookingController],
  providers: [BookingService, CartService, TechnicianRequestService, BookingConfigService],
  exports: [BookingConfigService],
})
export class BookingModule {}
