import { Controller, Get, Post, Body, Patch, Param, Query } from '@nestjs/common';
import { PaymentService } from './payment.service.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import { UpdatePaymentDto } from './dto/update-payment.dto.js';
import { PaymentType } from '../common/enums/payment_type.js';

@Controller('payment')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post()
  create(@Body() createPaymentDto: CreatePaymentDto) {
    return this.paymentService.create(createPaymentDto);
  }

  @Post('rent')
  createRentPayment(@Body() data: { bookingId: number; amount: number; createdByAdminId: number; createdAt?: string }) {
    return this.paymentService.createRentPayment(data);
  }

  @Post('deposit')
  createDepositPayment(@Body() data: { bookingId: number; amount: number; createdByAdminId: number; createdAt?: string }) {
    return this.paymentService.createDepositPayment(data);
  }

  @Post('deposit-refund')
  createDepositRefund(@Body() data: { bookingId: number; recipientUserId: number; amount: number; createdByAdminId: number; createdAt?: string }) {
    return this.paymentService.createDepositRefund(data);
  }

  @Post('owner-payout')
  createOwnerPayout(@Body() data: { recipientUserId: number; amount: number; createdByAdminId: number; bookingId?: number; createdAt?: string }) {
    return this.paymentService.createOwnerPayout(data);
  }

  @Post('technician-payout')
  createTechnicianPayout(@Body() data: { recipientUserId: number; amount: number; createdByAdminId: number; bookingId?: number; createdAt?: string }) {
    return this.paymentService.createTechnicianPayout(data);
  }

  @Get()
  findAll(
    @Query('bookingId') bookingId?: string,
    @Query('recipientUserId') recipientUserId?: string,
    @Query('type') type?: PaymentType,
    @Query('createdByAdminId') createdByAdminId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string
  ) {
    return this.paymentService.findAll({
      bookingId: bookingId ? +bookingId : undefined,
      recipientUserId: recipientUserId ? +recipientUserId : undefined,
      type,
      createdByAdminId: createdByAdminId ? +createdByAdminId : undefined,
      startDate,
      endDate,
    });
  }

  @Get('summary')
  getSummary(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('createdByAdminId') createdByAdminId?: string
  ) {
    return this.paymentService.getSummary({
      startDate,
      endDate,
      createdByAdminId: createdByAdminId ? +createdByAdminId : undefined,
    });
  }

  @Get('booking/:bookingId')
  findByBooking(@Param('bookingId') bookingId: string) {
    return this.paymentService.findByBooking(+bookingId);
  }

  @Get('recipient/:recipientUserId')
  findByRecipient(@Param('recipientUserId') recipientUserId: string) {
    return this.paymentService.findByRecipient(+recipientUserId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.paymentService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updatePaymentDto: UpdatePaymentDto) {
    return this.paymentService.update(+id, updatePaymentDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.paymentService.remove(+id);
  }
}