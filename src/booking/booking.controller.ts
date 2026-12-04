import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { BookingService } from './booking.service.js';
import { CartService } from './cart.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/guards.roles.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { CurrentUser } from '../common/decoraters/user.decorater.js';
import { AddToCartDto } from './dto/request/customer/add-to-cart.dto.js';
import { SetDeliveryDto } from './dto/request/customer/set-delivery.dto.js';
import { ConfirmBookingDto } from './dto/request/customer/confirm-booking.dto.js';
import { FilterMyBookingsDto } from './dto/request/customer/filter-my-bookings.dto.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('bookings')
export class BookingController {
  constructor(
    private readonly cartService: CartService,
    private readonly bookingService: BookingService,
  ) {}

  // ==================== مسارات السلة (زبون / مالك / فني) ====================

  @Roles(EnumRoles.CUSTOMER, EnumRoles.OWNER, EnumRoles.TECHNICIAN)
  @Get('cart')
  getCart(@CurrentUser('id') customerId: number) {
    return this.cartService.getCart(customerId);
  }

  @Roles(EnumRoles.CUSTOMER, EnumRoles.OWNER, EnumRoles.TECHNICIAN)
  @Post('cart/items')
  addToCart(
    @CurrentUser('id') customerId: number,
    @Body() dto: AddToCartDto,
  ) {
    return this.cartService.addToCart(customerId, dto);
  }

  @Roles(EnumRoles.CUSTOMER, EnumRoles.OWNER, EnumRoles.TECHNICIAN)
  @Delete('cart/items/:itemId')
  removeCartItem(
    @CurrentUser('id') customerId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    return this.cartService.removeCartItem(customerId, itemId);
  }

  @Roles(EnumRoles.CUSTOMER, EnumRoles.OWNER, EnumRoles.TECHNICIAN)
  @Delete('cart/packages/:packageId')
  removeCartPackage(
    @CurrentUser('id') customerId: number,
    @Param('packageId', ParseIntPipe) packageId: number,
  ) {
    return this.cartService.removeCartPackage(customerId, packageId);
  }

  @Roles(EnumRoles.CUSTOMER, EnumRoles.OWNER, EnumRoles.TECHNICIAN)
  @Put('cart/delivery')
  setDelivery(
    @CurrentUser('id') customerId: number,
    @Body() dto: SetDeliveryDto,
  ) {
    return this.cartService.setDelivery(customerId, dto);
  }

  @Roles(EnumRoles.CUSTOMER, EnumRoles.OWNER, EnumRoles.TECHNICIAN)
  @Post('confirm')
  confirmBooking(
    @CurrentUser('id') customerId: number,
    @Body() dto: ConfirmBookingDto,
  ) {
    return this.cartService.confirmBooking(customerId, dto);
  }

  // ==================== مسارات حجوزاتي (زبون / مالك / فني) ====================

  @Roles(EnumRoles.CUSTOMER, EnumRoles.OWNER, EnumRoles.TECHNICIAN)
  @Get('my')
  getMyBookings(
    @CurrentUser('id') customerId: number,
    @Query() query: FilterMyBookingsDto,
  ) {
    return this.bookingService.getMyBookings(customerId, query);
  }

  @Roles(EnumRoles.CUSTOMER, EnumRoles.OWNER, EnumRoles.TECHNICIAN)
  @Get(':id')
  getBookingDetails(
    @CurrentUser('id') customerId: number,
    @Param('id', ParseIntPipe) bookingId: number,
  ) {
    return this.bookingService.getBookingDetails(customerId, bookingId);
  }

  @Roles(EnumRoles.CUSTOMER, EnumRoles.OWNER, EnumRoles.TECHNICIAN)
  @Patch(':id/cancel')
  cancelBooking(
    @CurrentUser('id') customerId: number,
    @Param('id', ParseIntPipe) bookingId: number,
  ) {
    return this.bookingService.cancelBooking(customerId, bookingId);
  }
}
