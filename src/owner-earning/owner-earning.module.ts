import { Module } from '@nestjs/common';
import { OwnerEarningService } from './owner-earning.service.js';
import { OwnerEarningController } from './owner-earning.controller.js';

@Module({
  controllers: [OwnerEarningController],
  providers: [OwnerEarningService],
})
export class OwnerEarningModule {}
