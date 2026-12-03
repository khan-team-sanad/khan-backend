import { Module } from '@nestjs/common';
import { BookingController } from './booking.controller.js';
import { BookingService } from './booking.service.js';
import { CartService } from './cart.service.js';
import { BookingConfigService } from './booking-config.service.js';
import { BookingConfigModule } from './booking-config.module.js';

@Module({
  imports: [BookingConfigModule],
  controllers: [BookingController],
  providers: [BookingService, CartService],
  exports: [BookingConfigService],
})
export class BookingModule {}
