import { Module } from '@nestjs/common';
import { ToolService } from './tool.service.js';
import { ToolController } from './tool.controller.js';

@Module({
  controllers: [ToolController],
  providers: [ToolService],
})
export class ToolModule {}
