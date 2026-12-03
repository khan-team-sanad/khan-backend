import {
  BadRequestException,
  Delete,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFiles,
} from '@nestjs/common';
import { AdminController } from '../common/admin-controller.decorator.js';
import { UploadFiles } from '../../common/decoraters/upload-files.decorater.js';
import { AdminToolImagesService } from './admin-tool-images.service.js';

@AdminController('tool-images')
export class AdminToolImagesController {
  constructor(private readonly toolImagesService: AdminToolImagesService) {}

  @Post(':toolId')
  @UploadFiles({
    fieldName: 'images',
    folder: 'tools/images',
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxSizeMB: 5,
    maxCount: 5,
  })
  uploadImages(
    @Param('toolId', ParseIntPipe) toolId: number,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('يجب رفع صورة واحدة على الأقل');
    }
    return this.toolImagesService.createMany(toolId, files);
  }

  @Patch(':id/primary')
  setPrimary(@Param('id', ParseIntPipe) id: number) {
    return this.toolImagesService.setPrimary(id);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.toolImagesService.remove(id);
  }
}
