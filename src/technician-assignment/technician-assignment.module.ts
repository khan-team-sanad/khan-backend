import { Module } from '@nestjs/common';
import { TechnicianAssignmentService } from './technician-assignment.service.js';
import { TechnicianAssignmentController } from './technician-assignment.controller.js';
import { AdminTechnicianAssignmentController } from './admin-technician-assignment.controller.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PaymentModule } from '../payment/payment.module.js';

@Module({
  imports: [PaymentModule, NotificationsModule],
  controllers: [TechnicianAssignmentController, AdminTechnicianAssignmentController],
  providers: [TechnicianAssignmentService],
  exports: [TechnicianAssignmentService],
})
export class TechnicianAssignmentModule {}
