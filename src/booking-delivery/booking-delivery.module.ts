import { Module } from '@nestjs/common';
import { BookingDeliveryService } from './booking-delivery.service.js';
import { BookingDeliveryController } from './booking-delivery.controller.js';

@Module({
  controllers: [BookingDeliveryController],
  providers: [BookingDeliveryService],
})
export class BookingDeliveryModule {}
