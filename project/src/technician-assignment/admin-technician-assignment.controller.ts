import { Body, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { AdminController } from '../admin/common/admin-controller.decorator.js';
import { CurrentUser } from '../common/decoraters/user.decorater.js';
import { TechnicianAssignmentService } from './technician-assignment.service.js';
import { FilterAssignmentsAdminDto } from './dto/filter-technician-requests.dto.js';
import { PayTechnicianDto } from './dto/pay-technician.dto.js';

@AdminController('technician-assignments')
export class AdminTechnicianAssignmentController {
  constructor(private readonly service: TechnicianAssignmentService) {}

  @Get()
  findAll(@Query() query: FilterAssignmentsAdminDto) {
    return this.service.findAll(query);
  }

  // Who is owed what (completed, unpaid jobs grouped by technician).
  @Get('balances')
  getBalances() {
    return this.service.getBalances();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post('pay')
  pay(@CurrentUser('id') adminId: number, @Body() dto: PayTechnicianDto) {
    return this.service.pay(adminId, dto);
  }

  @Patch(':id/reopen')
  reopen(@Param('id', ParseIntPipe) id: number) {
    return this.service.reopen(id);
  }
}
