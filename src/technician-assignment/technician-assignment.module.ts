import { Module } from '@nestjs/common';
import { TechnicianAssignmentService } from './technician-assignment.service.js';
import { TechnicianAssignmentController } from './technician-assignment.controller.js';
import { AdminTechnicianAssignmentController } from './admin-technician-assignment.controller.js';
import { BookingConfigModule } from '../booking/booking-config.module.js';
import { PaymentModule } from '../payment/payment.module.js';

@Module({
  imports: [BookingConfigModule, PaymentModule],
  controllers: [TechnicianAssignmentController, AdminTechnicianAssignmentController],
  providers: [TechnicianAssignmentService],
  exports: [TechnicianAssignmentService],
})
export class TechnicianAssignmentModule {}
