import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UploadedFiles,
} from '@nestjs/common';
import { BookingAdminService } from './booking-admin.service.js';

import { HandoverBookingDto } from './dto/request/admin/handover-booking.dto.js';

import { SetDriverDto } from './dto/request/admin/set-driver.dto.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { UploadFiles } from '../common/decoraters/upload-files.decorater.js';
import { CurrentUser } from '../common/decoraters/user.decorater.js';
import { FilterBookingsAdminDto } from './dto/request/admin/filter-bookings-admin.dto.js';
import { ReturnBookingDto } from './dto/request/admin/return-booking.dto.js';
import { AdminCancelBookingDto } from './dto/request/admin/admin-cancel-booking.dto.js';

const INSPECTION_UPLOAD_OPTIONS = {
  fieldName: 'images',
  folder: 'inspections',
  allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
  maxSizeMB: 5,
  maxCount: 10,
};

@Roles(EnumRoles.ADMIN)
@Controller('bookings/admin')
export class BookingAdminController {
  constructor(private readonly bookingAdminService: BookingAdminService) {}

  @Get()
  getAllBookings(@Query() query: FilterBookingsAdminDto) {
    return this.bookingAdminService.getAllBookings(query);
  }

  @Get(':id')
  getBookingById(@Param('id', ParseIntPipe) bookingId: number) {
    return this.bookingAdminService.getBookingById(bookingId);
  }

  @Patch(':id/handover')
  @UploadFiles(INSPECTION_UPLOAD_OPTIONS)
  handoverBooking(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) bookingId: number,
    @Body() dto: HandoverBookingDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.bookingAdminService.handoverBooking(
      adminId,
      bookingId,
      dto,
      files,
    );
  }

  @Patch(':id/return')
  @UploadFiles(INSPECTION_UPLOAD_OPTIONS)
  returnBooking(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) bookingId: number,
    @Body() dto: ReturnBookingDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.bookingAdminService.returnBooking(
      adminId,
      bookingId,
      dto,
      files,
    );
  }

  @Patch(':id/no-show')
  markNoShow(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) bookingId: number,
  ) {
    return this.bookingAdminService.markNoShow(adminId, bookingId);
  }

  @Patch(':id/cancel')
  adminCancelBooking(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) bookingId: number,
    @Body() dto: AdminCancelBookingDto,
  ) {
    return this.bookingAdminService.adminCancelBooking(adminId, bookingId, dto);
  }

  @Patch(':id/driver')
  setDriver(
    @Param('id', ParseIntPipe) bookingId: number,
    @Body() dto: SetDriverDto,
  ) {
    return this.bookingAdminService.setDriver(bookingId, dto);
  }
}