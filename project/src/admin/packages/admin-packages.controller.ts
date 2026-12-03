import {
  Body,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFile,
} from '@nestjs/common';
import { AdminController } from '../common/admin-controller.decorator.js';
import { UploadFile } from '../../common/decoraters/upload_file.decorater.js';
import { AdminPackagesService } from './admin-packages.service.js';
import { CreatePackageDto, PackageToolItemDto } from './dto/create-package.dto.js';
import { UpdatePackageDto } from './dto/update-package.dto.js';

@AdminController('packages')
export class AdminPackagesController {
  constructor(private readonly packagesService: AdminPackagesService) {}

  @UploadFile({
    fieldName: 'image',
    folder: 'packages',
    allowedTypes: ['image/png', 'image/jpeg', 'image/webp'],
    maxSizeMB: 5,
  })
  @Post()
  create(
    @Body() dto: CreatePackageDto,
    @UploadedFile() image?: Express.Multer.File,
  ) {
    const imageUrl = image ? `uploads/packages/${image.filename}` : undefined;
    return this.packagesService.create(dto, imageUrl);
  }

  @Get()
  findAll() {
    return this.packagesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.packagesService.findOne(id);
  }

  @UploadFile({
    fieldName: 'image',
    folder: 'packages',
    allowedTypes: ['image/png', 'image/jpeg', 'image/webp'],
    maxSizeMB: 5,
  })
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePackageDto,
    @UploadedFile() image?: Express.Multer.File,
  ) {
    const newImageUrl = image ? `uploads/packages/${image.filename}` : undefined;
    return this.packagesService.update(id, dto, newImageUrl);
  }

  @Patch(':id/toggle-active')
  toggleActive(@Param('id', ParseIntPipe) id: number) {
    return this.packagesService.toggleActive(id);
  }

  @Post(':id/tools')
  addToolToPackage(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PackageToolItemDto,
  ) {
    return this.packagesService.addToolToPackage(id, dto);
  }

  @Delete(':id/tools/:toolId')
  removeToolFromPackage(
    @Param('id', ParseIntPipe) id: number,
    @Param('toolId', ParseIntPipe) toolId: number,
  ) {
    return this.packagesService.removeToolFromPackage(id, toolId);
  }
}
