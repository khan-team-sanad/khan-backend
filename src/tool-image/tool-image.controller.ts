import {
  Controller,
  Post,
  Patch,
  Delete,
  Param,
  ParseIntPipe,
  UploadedFiles,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { ToolImageService } from './tool-image.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/guards.roles.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { UploadFiles } from '../common/decoraters/upload-files.decorater.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(EnumRoles.ADMIN)
@Controller('tool-image')
export class ToolImageController {
  constructor(private readonly toolImageService: ToolImageService) {}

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
    return this.toolImageService.createMany(toolId, files);
  }

  @Patch(':id/primary')
  setPrimary(@Param('id', ParseIntPipe) id: number) {
    return this.toolImageService.setPrimary(id);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.toolImageService.remove(id);
  }
}