import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import { UpdatePaymentDto } from './dto/update-payment.dto.js';
import { PaymentType } from '../common/enums/payment_type.js';

@Injectable()
export class PaymentService {
  constructor(private readonly prisma: PrismaService) {}

  // CREATE - POST /payment
  async create(d: CreatePaymentDto) {
    try {
      // Validate booking exists if provided
      if (d.bookingId) {
        const booking = await this.prisma.booking.findUnique({ where: { id: d.bookingId } });
        if (!booking) {
          throw new NotFoundException('الحجز غير موجود');
        }
      }

      // Validate recipient user exists if provided
      if (d.recipientUserId) {
        const user = await this.prisma.user.findUnique({ where: { id: d.recipientUserId } });
        if (!user) {
          throw new NotFoundException('المستلم غير موجود');
        }
      }

      // Validate createdByAdmin exists
      const admin = await this.prisma.user.findUnique({ where: { id: d.createdByAdminId } });
      if (!admin) {
        throw new NotFoundException('المسجل غير موجود');
      }

      return await this.prisma.payment.create({
        data: {
          ...d,
          createdAt: d.createdAt ? new Date(d.createdAt) : new Date(),
        },
        include: {
          booking: true,
          recipientUser: true,
          createdByAdmin: true,
        },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new BadRequestException('الدفع موجود مسبقاً');
      }
      throw e;
    }
  }

  // CREATE RENT PAYMENT - POST /payment/rent
  async createRentPayment(data: {
    bookingId: number;
    amount: number;
    createdByAdminId: number;
    createdAt?: string;
  }) {
    return this.create({
      bookingId: data.bookingId,
      type: PaymentType.RENT,
      amount: data.amount,
      createdByAdminId: data.createdByAdminId,
      createdAt: data.createdAt,
    });
  }

  // CREATE DEPOSIT PAYMENT - POST /payment/deposit
  async createDepositPayment(data: {
    bookingId: number;
    amount: number;
    createdByAdminId: number;
    createdAt?: string;
  }) {
    return this.create({
      bookingId: data.bookingId,
      type: PaymentType.DEPOSIT,
      amount: data.amount,
      createdByAdminId: data.createdByAdminId,
      createdAt: data.createdAt,
    });
  }

  // CREATE DEPOSIT REFUND - POST /payment/deposit-refund
  async createDepositRefund(data: {
    bookingId: number;
    recipientUserId: number;
    amount: number;
    createdByAdminId: number;
    createdAt?: string;
  }) {
    return this.create({
      bookingId: data.bookingId,
      recipientUserId: data.recipientUserId,
      type: PaymentType.DEPOSIT_REFUND,
      amount: data.amount,
      createdByAdminId: data.createdByAdminId,
      createdAt: data.createdAt,
    });
  }

  // CREATE OWNER PAYOUT - POST /payment/owner-payout
  async createOwnerPayout(data: {
    recipientUserId: number;
    amount: number;
    createdByAdminId: number;
    bookingId?: number;
    createdAt?: string;
  }) {
    return this.create({
      bookingId: data.bookingId,
      recipientUserId: data.recipientUserId,
      type: PaymentType.OWNER_PAYOUT,
      amount: data.amount,
      createdByAdminId: data.createdByAdminId,
      createdAt: data.createdAt,
    });
  }

  // CREATE TECHNICIAN PAYOUT - POST /payment/technician-payout
  async createTechnicianPayout(data: {
    recipientUserId: number;
    amount: number;
    createdByAdminId: number;
    bookingId?: number;
    createdAt?: string;
  }) {
    return this.create({
      bookingId: data.bookingId,
      recipientUserId: data.recipientUserId,
      type: PaymentType.TECHNICIAN_PAYOUT,
      amount: data.amount,
      createdByAdminId: data.createdByAdminId,
      createdAt: data.createdAt,
    });
  }

  // GET ALL - GET /payment
  async findAll(filters?: {
    bookingId?: number;
    recipientUserId?: number;
    type?: PaymentType;
    createdByAdminId?: number;
    startDate?: string;
    endDate?: string;
  }) {
    const where: any = {};

    if (filters?.bookingId) where.bookingId = filters.bookingId;
    if (filters?.recipientUserId) where.recipientUserId = filters.recipientUserId;
    if (filters?.type) where.type = filters.type;
    if (filters?.createdByAdminId) where.createdByAdminId = filters.createdByAdminId;
    if (filters?.startDate || filters?.endDate) {
      where.createdAt = {};
      if (filters.startDate) where.createdAt.gte = new Date(filters.startDate);
      if (filters.endDate) where.createdAt.lte = new Date(filters.endDate);
    }

    return this.prisma.payment.findMany({
      where,
      include: {
        booking: { include: { customer: true } },
        recipientUser: true,
        createdByAdmin: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // GET BY ID - GET /payment/:id
  async findOne(id: number) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        booking: { include: { customer: true } },
        recipientUser: true,
        createdByAdmin: true,
      },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID #${id} not found`);
    }

    return payment;
  }

  // GET BY BOOKING - GET /payment/booking/:bookingId
  async findByBooking(bookingId: number) {
    return this.prisma.payment.findMany({
      where: { bookingId },
      include: { recipientUser: true, createdByAdmin: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // GET BY RECIPIENT - GET /payment/recipient/:recipientUserId
  async findByRecipient(recipientUserId: number) {
    return this.prisma.payment.findMany({
      where: { recipientUserId },
      include: { booking: true, createdByAdmin: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // GET PAYMENT SUMMARY - GET /payment/summary
  async getSummary(filters?: { startDate?: string; endDate?: string; createdByAdminId?: number }) {
    const where: any = {};

    if (filters?.createdByAdminId) where.createdByAdminId = filters.createdByAdminId;
    if (filters?.startDate || filters?.endDate) {
      where.createdAt = {};
      if (filters.startDate) where.createdAt.gte = new Date(filters.startDate);
      if (filters.endDate) where.createdAt.lte = new Date(filters.endDate);
    }

    const [byType, totals] = await Promise.all([
      this.prisma.payment.groupBy({
        by: ['type'],
        where,
        _sum: { amount: true },
        _count: true,
      }),
      this.prisma.payment.aggregate({
        where,
        _sum: { amount: true },
        _count: true,
      }),
    ]);

    const typeSummary = byType.reduce((acc, item) => {
      acc[item.type] = { amount: item._sum.amount || 0, count: item._count };
      return acc;
    }, {} as Record<string, { amount: number; count: number }>);

    return {
      byType: typeSummary,
      total: { amount: totals._sum.amount || 0, count: totals._count },
    };
  }

  // UPDATE - PATCH /payment/:id
  async update(id: number, d: UpdatePaymentDto) {
    await this.findOne(id);

    try {
      return await this.prisma.payment.update({
        where: { id },
        data: { ...d },
        include: {
          booking: { include: { customer: true } },
          recipientUser: true,
          createdByAdmin: true,
        },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new BadRequestException('الدفع موجود مسبقاً');
      }
      throw e;
    }
  }

  // DELETE - DELETE /payment/:id
  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.payment.delete({ where: { id } });
  }
}