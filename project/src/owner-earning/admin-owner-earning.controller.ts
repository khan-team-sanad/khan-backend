import { Body, Get, Post, Query } from '@nestjs/common';
import { AdminController } from '../admin/common/admin-controller.decorator.js';
import { CurrentUser } from '../common/decoraters/user.decorater.js';
import { OwnerEarningService } from './owner-earning.service.js';
import { FilterEarningsAdminDto } from './dto/filter-earnings-admin.dto.js';
import { PayOwnerDto } from './dto/pay-owner.dto.js';

@AdminController('owner-earnings')
export class AdminOwnerEarningController {
  constructor(private readonly service: OwnerEarningService) {}

  @Get()
  getAllEarnings(@Query() query: FilterEarningsAdminDto) {
    return this.service.getAllEarnings(query);
  }

  // Who is owed what (pending earnings grouped by owner).
  @Get('balances')
  getBalances() {
    return this.service.getBalances();
  }

  // Pays an owner in one go: earnings → PAID + one OWNER_PAYOUT movement (C59–C63).
  @Post('pay')
  payOwner(@CurrentUser('id') adminId: number, @Body() dto: PayOwnerDto) {
    return this.service.payOwner(adminId, dto);
  }
}
