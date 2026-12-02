import { Module } from '@nestjs/common';
import { BookingService } from './booking.service.js';
import { BookingController } from './booking.controller.js';
import { BookingAdminController } from './booking-admin.controller.js';
import { BookingAdminService } from './booking-admin.service.js';


@Module({
  controllers: [BookingController , BookingAdminController ],
  providers: [BookingService , BookingAdminService],
})
export class BookingModule {}
