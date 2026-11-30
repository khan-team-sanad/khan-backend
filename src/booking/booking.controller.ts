import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { BookingService } from './booking.service.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { UpdateBookingDto } from './dto/update-booking.dto.js';
import { BookingStatus } from '../common/enums/booking_status.js';
import { CancelReason } from '../common/enums/cancel_reason.js';
import { BookingItemToolDto } from './dto/create-booking.dto.js';

@Controller('booking')
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  // ==================== CART ENDPOINTS ====================

  @Get('cart/:customerId')
  getOrCreateCart(@Param('customerId') customerId: string) {
    return this.bookingService.getOrCreateCart(+customerId);
  }

  @Post('cart/:customerId/items')
  addItemToCart(@Param('customerId') customerId: string, @Body() item: BookingItemToolDto) {
    return this.bookingService.addItemToCart(+customerId, item);
  }

  @Delete('cart/:customerId/items/:itemId')
  removeItemFromCart(@Param('customerId') customerId: string, @Param('itemId') itemId: string) {
    return this.bookingService.removeItemFromCart(+customerId, +itemId);
  }

  @Patch('cart/:customerId/items/:itemId')
  updateCartItem(@Param('customerId') customerId: string, @Param('itemId') itemId: string, @Body() data: Partial<BookingItemToolDto>) {
    return this.bookingService.updateCartItem(+customerId, +itemId, data);
  }

  @Delete('cart/:customerId')
  clearCart(@Param('customerId') customerId: string) {
    return this.bookingService.clearCart(+customerId);
  }

  @Post('cart/:customerId/checkout')
  checkoutCart(
    @Param('customerId') customerId: string,
    @Body() data: { startTime: string; endTime: string; rentalType: string; deliveryMethod: string; returnMethod: string; delivery?: any }
  ) {
    return this.bookingService.checkoutCart(+customerId, data);
  }

  // ==================== BOOKING ENDPOINTS ====================

  @Post()
  create(@Body() createBookingDto: CreateBookingDto) {
    return this.bookingService.create(createBookingDto);
  }

  @Get()
  findAll() {
    return this.bookingService.findAll();
  }

  @Get('customer/:customerId')
  findByCustomer(@Param('customerId') customerId: string) {
    return this.bookingService.findByCustomer(+customerId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bookingService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBookingDto: UpdateBookingDto) {
    return this.bookingService.update(+id, updateBookingDto);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() body: { status: BookingStatus; userId?: number }
  ) {
    return this.bookingService.updateStatus(+id, body.status, body.userId);
  }

  @Post(':id/cancel')
  cancel(
    @Param('id') id: string,
    @Body() body: { cancelReason: CancelReason; cancelledByUserId: number }
  ) {
    return this.bookingService.cancel(+id, body.cancelReason, body.cancelledByUserId);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.bookingService.remove(+id);
  }
}