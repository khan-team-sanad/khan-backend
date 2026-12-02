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
import { TechnicianRequestService } from './technician-request.service.js';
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
    private readonly technicianRequestService: TechnicianRequestService,
  ) {}

  // ==================== مسارات السلة (Customer) ====================

  @Roles(EnumRoles.CUSTOMER)
  @Get('cart')
  getCart(@CurrentUser('id') customerId: number) {
    return this.cartService.getCart(customerId);
  }

  @Roles(EnumRoles.CUSTOMER)
  @Post('cart/items')
  addToCart(
    @CurrentUser('id') customerId: number,
    @Body() dto: AddToCartDto,
  ) {
    return this.cartService.addToCart(customerId, dto);
  }

  @Roles(EnumRoles.CUSTOMER)
  @Delete('cart/items/:itemId')
  removeCartItem(
    @CurrentUser('id') customerId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    return this.cartService.removeCartItem(customerId, itemId);
  }

  @Roles(EnumRoles.CUSTOMER)
  @Delete('cart/packages/:packageId')
  removeCartPackage(
    @CurrentUser('id') customerId: number,
    @Param('packageId', ParseIntPipe) packageId: number,
  ) {
    return this.cartService.removeCartPackage(customerId, packageId);
  }

  @Roles(EnumRoles.CUSTOMER)
  @Put('cart/delivery')
  setDelivery(
    @CurrentUser('id') customerId: number,
    @Body() dto: SetDeliveryDto,
  ) {
    return this.cartService.setDelivery(customerId, dto);
  }

  @Roles(EnumRoles.CUSTOMER)
  @Post('confirm')
  confirmBooking(
    @CurrentUser('id') customerId: number,
    @Body() dto: ConfirmBookingDto,
  ) {
    return this.cartService.confirmBooking(customerId, dto);
  }

  // ==================== مسارات حجوزات الزبون (Customer) ====================

  @Roles(EnumRoles.CUSTOMER)
  @Get('my')
  getMyBookings(
    @CurrentUser('id') customerId: number,
    @Query() query: FilterMyBookingsDto,
  ) {
    return this.bookingService.getMyBookings(customerId, query);
  }

  @Roles(EnumRoles.CUSTOMER)
  @Get(':id')
  getBookingDetails(
    @CurrentUser('id') customerId: number,
    @Param('id', ParseIntPipe) bookingId: number,
  ) {
    return this.bookingService.getBookingDetails(customerId, bookingId);
  }

  @Roles(EnumRoles.CUSTOMER)
  @Patch(':id/cancel')
  cancelBooking(
    @CurrentUser('id') customerId: number,
    @Param('id', ParseIntPipe) bookingId: number,
  ) {
    return this.bookingService.cancelBooking(customerId, bookingId);
  }

  // ==================== مسارات الفنيين (Technician) ====================

  @Roles(EnumRoles.TECHNICIAN)
  @Get('technician/available')
  getAvailableTechnicianRequests(@CurrentUser('id') technicianId: number) {
    return this.technicianRequestService.getAvailableTechnicianRequests(technicianId);
  }

  @Roles(EnumRoles.TECHNICIAN)
  @Get('technician/my')
  getMyTechnicianAssignments(@CurrentUser('id') technicianId: number) {
    return this.technicianRequestService.getMyTechnicianAssignments(technicianId);
  }

  @Roles(EnumRoles.TECHNICIAN)
  @Patch(':id/technician/accept')
  acceptTechnicianRequest(
    @CurrentUser('id') technicianId: number,
    @Param('id', ParseIntPipe) bookingId: number,
  ) {
    return this.technicianRequestService.acceptTechnicianRequest(technicianId, bookingId);
  }
}
