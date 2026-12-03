import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { EarningStatus } from '../common/enums/earning_status.js';
import { DefaultArgs, Decimal } from '@prisma/client/runtime/client';
import { PrismaClient } from '../generated/prisma/internal/class.js';
import { GlobalOmitConfig } from '../generated/prisma/internal/prismaNamespace.js';

@Injectable()
export class OwnerEarningService {
  createForItems(tx: Omit<PrismaClient<never, GlobalOmitConfig | undefined, DefaultArgs>, "$connect" | "$disconnect" | "$on" | "$use" | "$extends">, finalItems: { id: number; priceAtBooking: number; toolUnit: { ownerId: number | null; ownerCommissionRate: Decimal | null; } | null; }[]) {
    throw new Error('Method not implemented.');
  }
  constructor(private readonly prisma: PrismaService) {}

  // GET ALL - GET /owner-earning
  async findAll(filters?: { ownerId?: number; status?: EarningStatus; bookingId?: number }) {
    const where: any = {};

    if (filters?.ownerId) where.ownerId = filters.ownerId;
    if (filters?.status) where.status = filters.status;
    if (filters?.bookingId) {
      where.bookingItem = { bookingId: filters.bookingId };
    }

    return this.prisma.ownerEarning.findMany({
      where,
      include: {
        owner: true,
        bookingItem: {
          include: {
            tool: true,
            toolUnit: true,
            booking: { include: { customer: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // GET BY OWNER - GET /owner-earning/owner/:ownerId
  async findByOwner(ownerId: number) {
    return this.prisma.ownerEarning.findMany({
      where: { ownerId },
      include: {
        bookingItem: {
          include: {
            tool: true,
            toolUnit: true,
            booking: { include: { customer: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // GET BY ID - GET /owner-earning/:id
  async findOne(id: number) {
    const earning = await this.prisma.ownerEarning.findUnique({
      where: { id },
      include: {
        owner: true,
        bookingItem: {
          include: {
            tool: true,
            toolUnit: true,
            booking: { include: { customer: true } },
          },
        },
      },
    });

    if (!earning) {
      throw new NotFoundException(`OwnerEarning with ID #${id} not found`);
    }

    return earning;
  }

  // GET BY BOOKING ITEM - GET /owner-earning/booking-item/:bookingItemId
  async findByBookingItem(bookingItemId: number) {
    return this.prisma.ownerEarning.findUnique({
      where: { bookingItemId },
      include: {
        owner: true,
        bookingItem: {
          include: {
            tool: true,
            toolUnit: true,
            booking: { include: { customer: true } },
          },
        },
      },
    });
  }

  // UPDATE STATUS - PATCH /owner-earning/:id/status
  async updateStatus(id: number, status: EarningStatus) {
    const earning = await this.findOne(id);

    if (earning.status === EarningStatus.PAID && status === EarningStatus.PENDING) {
      throw new BadRequestException('لا يمكن إعادة أرباح مدفوعة إلى معلقة');
    }

    const updateData: any = { status };

    if (status === EarningStatus.PAID) {
      updateData.paidAt = new Date();
    } else if (status === EarningStatus.PENDING) {
      updateData.paidAt = null;
    }

    return this.prisma.ownerEarning.update({
      where: { id },
      data: updateData,
      include: {
        owner: true,
        bookingItem: {
          include: {
            tool: true,
            toolUnit: true,
            booking: { include: { customer: true } },
          },
        },
      },
    });
  }

  // MARK AS PAID - POST /owner-earning/:id/pay
  async markAsPaid(id: number) {
    return this.updateStatus(id, EarningStatus.PAID);
  }

  // GET OWNER SUMMARY - GET /owner-earning/owner/:ownerId/summary
  async getOwnerSummary(ownerId: number) {
    const [pending, paid, total] = await Promise.all([
      this.prisma.ownerEarning.aggregate({
        where: { ownerId, status: EarningStatus.PENDING },
        _sum: { amount: true },
        _count: true,
      }),
      this.prisma.ownerEarning.aggregate({
        where: { ownerId, status: EarningStatus.PAID },
        _sum: { amount: true },
        _count: true,
      }),
      this.prisma.ownerEarning.aggregate({
        where: { ownerId },
        _sum: { amount: true },
        _count: true,
      }),
    ]);

    return {
      pending: { amount: pending._sum.amount || 0, count: pending._count },
      paid: { amount: paid._sum.amount || 0, count: paid._count },
      total: { amount: total._sum.amount || 0, count: total._count },
    };
  }

  // CALCULATE & CREATE EARNING (internal - called when booking completed)
  async calculateAndCreateEarning(bookingItemId: number) {
    const bookingItem = await this.prisma.bookingItem.findUnique({
      where: { id: bookingItemId },
      include: {
        toolUnit: { include: { owner: true } },
        booking: true,
        tool: true,
      },
    });

    if (!bookingItem) {
      throw new NotFoundException('عنصر الحجز غير موجود');
    }

    if (!bookingItem.toolUnit?.ownerId) {
      return null; // No owner, no earning
    }

    // Check if earning already exists
    const existing = await this.prisma.ownerEarning.findUnique({
      where: { bookingItemId },
    });

    if (existing) {
      return existing;
    }

    // Calculate amount based on booking item price and owner commission
    const commissionRate = bookingItem.toolUnit.ownerCommissionRate || 0;
    const baseAmount = bookingItem.priceAtBooking + (bookingItem.protectionFeeAtBooking || 0);
    const amount = Math.round(baseAmount * (commissionRate / 100));

    return this.prisma.ownerEarning.create({
      data: {
        ownerId: bookingItem.toolUnit.ownerId,
        bookingItemId,
        amount,
        commissionRateAtBooking: commissionRate,
        status: EarningStatus.PENDING,
      },
      include: { owner: true, bookingItem: { include: { tool: true } } },
    });
  }
}