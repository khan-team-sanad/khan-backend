import { Module } from '@nestjs/common';
import { OwnerEarningService } from './owner-earning.service.js';
import { OwnerEarningController } from './owner-earning.controller.js';
import { AdminOwnerEarningController } from './admin-owner-earning.controller.js';
import { PaymentModule } from '../payment/payment.module.js';

@Module({
  imports: [PaymentModule],
  controllers: [OwnerEarningController, AdminOwnerEarningController],
  providers: [OwnerEarningService],
  exports: [OwnerEarningService],
})
export class OwnerEarningModule {}
