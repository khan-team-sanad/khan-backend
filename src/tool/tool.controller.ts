import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { ToolService } from './tool.service.js';
import { CreateToolDto } from './dto/create-tool.dto.js';
import { UpdateToolDto } from './dto/update-tool.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/guards.roles.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { UploadFile } from '../common/decoraters/upload_file.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { FilterToolDto } from './dto/filter-tool.dto.js';
import { AdminFilterToolDto } from './dto/admin-filter.dto.js';
import { IMAGES_EXTENSIONS, VIDEOS_EXTENSIONS } from '../common/constants/index.js';

@Controller('tools')
export class ToolController {
  constructor(private readonly toolService: ToolService) { }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @UploadFile({
    fieldName: 'image',
    folder: 'tools/images',
    allowedTypes: IMAGES_EXTENSIONS,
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
    return this.toolService.create(createToolDto, imageUrl);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Patch(':id/safety-video')
  @UploadFile({
    fieldName: 'video',
    folder: 'tools/videos',
    allowedTypes: VIDEOS_EXTENSIONS,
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
    return this.toolService.uploadSafetyVideo(id, videoUrl);
  }

  @Get()
  findAll(@Query() query: FilterToolDto) {
    return this.toolService.findAll(query);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Get('admin')
  findAllForAdmin(@Query() query: AdminFilterToolDto) {
    return this.toolService.findAllForAdmin(query);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Get('admin/:id')
  findOneForAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.toolService.findOneForAdmin(id);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.toolService.findOne(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateToolDto: UpdateToolDto,
  ) {
    return this.toolService.update(id, updateToolDto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Patch(':id/toggle-active')
  toggleActive(@Param('id', ParseIntPipe) id: number) {
    return this.toolService.toggleActive(id);
  }
}