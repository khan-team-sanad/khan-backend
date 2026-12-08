import { Module } from '@nestjs/common';
import { BookingController } from './booking.controller.js';
import { BookingAdminController } from './booking-admin.controller.js';
import { BookingService } from './booking.service.js';
import { BookingAdminService } from './booking-admin.service.js';
import { CartService } from './cart.service.js';
import { BookingConfigModule } from './booking-config.module.js';
import { PaymentModule } from '../payment/payment.module.js';
import { OwnerEarningModule } from '../owner-earning/owner-earning.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { TechnicianAssignmentModule } from '../technician-assignment/technician-assignment.module.js';

@Module({
  imports: [BookingConfigModule, PaymentModule, OwnerEarningModule, NotificationsModule, TechnicianAssignmentModule],
  controllers: [BookingController, BookingAdminController],
  providers: [BookingService, BookingAdminService, CartService],
  exports: [BookingConfigModule],
})
export class BookingModule {}
