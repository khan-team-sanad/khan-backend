import {
  BadRequestException,
  Body,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
} from '@nestjs/common';
import { AdminController } from '../common/admin-controller.decorator.js';
import { UploadFile } from '../../common/decoraters/upload_file.decorater.js';
import { AdminToolsService } from './admin-tools.service.js';
import { CreateToolDto } from './dto/create-tool.dto.js';
import { UpdateToolDto } from './dto/update-tool.dto.js';
import { AdminFilterToolDto } from './dto/admin-filter-tool.dto.js';

@AdminController('tools')
export class AdminToolsController {
  constructor(private readonly toolsService: AdminToolsService) { }

  @UploadFile({
    fieldName: 'image',
    folder: 'tools/images',
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxSizeMB: 5,
  })
  @Post()
  create(
    @Body() createToolDto: CreateToolDto,
    @UploadedFile() image: Express.Multer.File,
  ) {
    if (!image) {
      throw new BadRequestException('صورة الأداة مطلوبة');
    }

    const imageUrl = `uploads/tools/images/${image.filename}`;
    return this.toolsService.create(createToolDto, imageUrl);
  }

  @Patch(':id/safety-video')
  @UploadFile({
    fieldName: 'video',
    folder: 'tools/videos',
    allowedTypes: ['video/mp4', 'video/webm', 'video/quicktime'],
    maxSizeMB: 50,
  })
  uploadSafetyVideo(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('يرجى إرفاق ملف الفيديو');
    }

    const videoUrl = `uploads/tools/videos/${file.filename}`;
    return this.toolsService.uploadSafetyVideo(id, videoUrl);
  }

  @Get(':id/safety-video-qr')
  getSafetyVideoQr(@Param('id', ParseIntPipe) id: number) {
    return this.toolsService.getSafetyVideoQr(id);
  }

  @Get()
  findAll(@Query() query: AdminFilterToolDto) {
    return this.toolsService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.toolsService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateToolDto: UpdateToolDto,
  ) {
    return this.toolsService.update(id, updateToolDto);
  }

  @Patch(':id/toggle-active')
  toggleActive(@Param('id', ParseIntPipe) id: number) {
    return this.toolsService.toggleActive(id);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.toolsService.remove(id);
  }
}
