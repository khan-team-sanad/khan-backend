import {
  Body,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UploadedFiles,
} from '@nestjs/common';
import { AdminController } from '../admin/common/admin-controller.decorator.js';
import { UploadFiles } from '../common/decoraters/upload-files.decorater.js';
import { UploadFile } from '../common/decoraters/upload_file.decorater.js';
import { CurrentUser } from '../common/decoraters/user.decorater.js';
import { BookingAdminService, INSPECTIONS_FOLDER } from './booking-admin.service.js';
import { HandoverBookingDto } from './dto/request/admin/handover-booking.dto.js';
import { SetDriverDto } from './dto/request/admin/set-driver.dto.js';
import { FilterBookingsAdminDto } from './dto/request/admin/filter-bookings-admin.dto.js';
import { MarkItemLostDto, ReturnBookingItemDto } from './dto/request/admin/return-booking.dto.js';
import { AdminCancelBookingDto } from './dto/request/admin/admin-cancel-booking.dto.js';
import { SwapUnitDto } from './dto/request/admin/swap-unit.dto.js';

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

@AdminController('bookings')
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

  @Patch(':id/driver')
  setDriver(@Param('id', ParseIntPipe) bookingId: number, @Body() dto: SetDriverDto) {
    return this.bookingAdminService.setDriver(bookingId, dto);
  }

  @Patch(':id/items/:itemId/unit')
  swapUnit(
    @Param('id', ParseIntPipe) bookingId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: SwapUnitDto,
  ) {
    return this.bookingAdminService.swapUnit(bookingId, itemId, dto);
  }

  // multipart: `items` (JSON array) + `images` (one photo per item, same order)
  @Post(':id/handover')
  @UploadFiles({
    fieldName: 'images',
    folder: INSPECTIONS_FOLDER,
    allowedTypes: PHOTO_TYPES,
    maxSizeMB: 5,
    maxCount: 50,
  })
  handoverBooking(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) bookingId: number,
    @Body() dto: HandoverBookingDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.bookingAdminService.handoverBooking(adminId, bookingId, dto, files);
  }

  // multipart: damageLevel, notes?, actualReturnTime? + `image` (the return photo)
  @Post(':id/items/:itemId/return')
  @UploadFile({ fieldName: 'image', folder: INSPECTIONS_FOLDER, allowedTypes: PHOTO_TYPES, maxSizeMB: 5 })
  returnItem(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) bookingId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: ReturnBookingItemDto,
    @UploadedFile() image: Express.Multer.File,
  ) {
    return this.bookingAdminService.returnItem(adminId, bookingId, itemId, dto, image);
  }

  // multipart: notes + optional `image` (evidence)
  @Post(':id/items/:itemId/lost')
  @UploadFile({ fieldName: 'image', folder: INSPECTIONS_FOLDER, allowedTypes: PHOTO_TYPES, maxSizeMB: 5 })
  markItemLost(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) bookingId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: MarkItemLostDto,
    @UploadedFile() image?: Express.Multer.File,
  ) {
    return this.bookingAdminService.markItemLost(adminId, bookingId, itemId, dto, image);
  }

  @Patch(':id/no-show')
  markNoShow(@CurrentUser('id') adminId: number, @Param('id', ParseIntPipe) bookingId: number) {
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
}
