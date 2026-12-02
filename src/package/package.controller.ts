import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { PackageService } from './package.service.js';

// Public (read-only). Admin endpoints live in src/admin/packages.
@Controller('packages')
export class PackageController {
  constructor(private readonly packageService: PackageService) {}

  // للزبائن: جلب الباقات الفعالة فقط
  @Get()
  getAll() {
    return this.packageService.getAll();
  }

  @Get(':id')
  getById(@Param('id', ParseIntPipe) id: number) {
    return this.packageService.getById(id);
  }
}
