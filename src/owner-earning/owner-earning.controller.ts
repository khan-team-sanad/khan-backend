import { Controller, Get, Post, Body, Patch, Param, Query } from '@nestjs/common';
import { OwnerEarningService } from './owner-earning.service.js';
import { EarningStatus } from '../common/enums/earning_status.js';

@Controller('owner-earning')
export class OwnerEarningController {
  constructor(private readonly ownerEarningService: OwnerEarningService) {}

  @Get()
  findAll(
    @Query('ownerId') ownerId?: string,
    @Query('status') status?: EarningStatus,
    @Query('bookingId') bookingId?: string
  ) {
    return this.ownerEarningService.findAll({
      ownerId: ownerId ? +ownerId : undefined,
      status,
      bookingId: bookingId ? +bookingId : undefined,
    });
  }

  @Get('owner/:ownerId')
  findByOwner(@Param('ownerId') ownerId: string) {
    return this.ownerEarningService.findByOwner(+ownerId);
  }

  @Get('owner/:ownerId/summary')
  getOwnerSummary(@Param('ownerId') ownerId: string) {
    return this.ownerEarningService.getOwnerSummary(+ownerId);
  }

  @Get('booking-item/:bookingItemId')
  findByBookingItem(@Param('bookingItemId') bookingItemId: string) {
    return this.ownerEarningService.findByBookingItem(+bookingItemId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ownerEarningService.findOne(+id);
  }

  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() body: { status: EarningStatus }) {
    return this.ownerEarningService.updateStatus(+id, body.status);
  }

  @Post(':id/pay')
  markAsPaid(@Param('id') id: string) {
    return this.ownerEarningService.markAsPaid(+id);
  }
}