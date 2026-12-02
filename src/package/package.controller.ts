import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import { PackageService } from './package.service.js';
import { CreatePackageDto, PackageToolItemDto } from './dto/create-package.dto.js';
import { UpdatePackageDto } from './dto/update-package.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/guards.roles.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { UploadFile } from '../common/decoraters/upload_file.decorater.js';

@Controller('packages')
export class PackageController {
  constructor(private readonly packageService: PackageService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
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
    return this.packageService.create(dto, imageUrl);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Get('admin')
  getAllAdmin() {
    return this.packageService.getAllForAdmin();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Get('admin/:id')
  getByIdForAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.packageService.getByIdForAdmin(id);
  }

  // للزبائن: جلب الباقات الفعالة فقط
  @Get()
  getAll() {
    return this.packageService.getAll();
  }

  @Get(':id')
  getById(@Param('id', ParseIntPipe) id: number) {
    return this.packageService.getById(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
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
    return this.packageService.update(id, dto, newImageUrl);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Patch(':id/toggle-active')
  toggleActive(@Param('id', ParseIntPipe) id: number) {
    return this.packageService.toggleActive(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Post(':id/tools')
  addToolToPackage(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PackageToolItemDto,
  ) {
    return this.packageService.addToolToPackage(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Delete(':id/tools/:toolId')
  removeToolFromPackage(
    @Param('id', ParseIntPipe) id: number,
    @Param('toolId', ParseIntPipe) toolId: number,
  ) {
    return this.packageService.removeToolFromPackage(id, toolId);
  }
}