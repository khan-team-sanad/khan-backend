import { Module } from '@nestjs/common';
import { ToolImageService } from './tool-image.service.js';
import { ToolImageController } from './tool-image.controller.js';

@Module({
  controllers: [ToolImageController],
  providers: [ToolImageService],
})
export class ToolImageModule {}
