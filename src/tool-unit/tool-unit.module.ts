import { Module } from '@nestjs/common';
import { ToolUnitService } from './tool-unit.service.js';
import { ToolUnitController } from './tool-unit.controller.js';

@Module({
  controllers: [ToolUnitController],
  providers: [ToolUnitService],
})
export class ToolUnitModule {}
