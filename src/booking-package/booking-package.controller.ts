import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { BookingPackageService } from './booking-package.service.js';
import { CreateBookingPackageDto } from './dto/create-booking-package.dto.js';
import { UpdateBookingPackageDto } from './dto/update-booking-package.dto.js';

@Controller('booking-package')
export class BookingPackageController {
  constructor(private readonly bookingPackageService: BookingPackageService) {}

  @Post()
  create(@Body() createBookingPackageDto: CreateBookingPackageDto) {
    return this.bookingPackageService.create(createBookingPackageDto);
  }

  @Get()
  findAll() {
    return this.bookingPackageService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bookingPackageService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBookingPackageDto: UpdateBookingPackageDto) {
    return this.bookingPackageService.update(+id, updateBookingPackageDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.bookingPackageService.remove(+id);
  }
}
