import { Module } from '@nestjs/common';
import { InspectionService } from './inspection.service.js';
import { InspectionController } from './inspection.controller.js';

@Module({
  controllers: [InspectionController],
  providers: [InspectionService],
})
export class InspectionModule {}
