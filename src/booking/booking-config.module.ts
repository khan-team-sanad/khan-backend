import { Module } from '@nestjs/common';
import { BookingConfigService } from './booking-config.service.js';

@Module({
  providers: [BookingConfigService],
  exports: [BookingConfigService],
})
export class BookingConfigModule {}