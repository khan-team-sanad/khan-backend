import { Module } from '@nestjs/common';
import { BookingPackageService } from './booking-package.service.js';
import { BookingPackageController } from './booking-package.controller.js';

@Module({
  controllers: [BookingPackageController],
  providers: [BookingPackageService],
})
export class BookingPackageModule {}
