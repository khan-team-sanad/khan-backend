import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { BookingDeliveryService } from './booking-delivery.service.js';
import { CreateBookingDeliveryDto } from './dto/create-booking-delivery.dto.js';
import { UpdateBookingDeliveryDto } from './dto/update-booking-delivery.dto.js';

@Controller('booking-delivery')
export class BookingDeliveryController {
  constructor(private readonly bookingDeliveryService: BookingDeliveryService) {}

  @Post()
  create(@Body() createBookingDeliveryDto: CreateBookingDeliveryDto) {
    return this.bookingDeliveryService.create(createBookingDeliveryDto);
  }

  @Get()
  findAll() {
    return this.bookingDeliveryService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bookingDeliveryService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBookingDeliveryDto: UpdateBookingDeliveryDto) {
    return this.bookingDeliveryService.update(+id, updateBookingDeliveryDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.bookingDeliveryService.remove(+id);
  }
}
