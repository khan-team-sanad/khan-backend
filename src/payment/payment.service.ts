import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PaymentType } from '../common/enums/payment_type.js';
import { roundCash, sumBy } from '../booking/booking.pricing.js';
import { paymentSelect } from './payment.select.js';
import { FilterPaymentsDto } from './dto/filter-payments.dto.js';
import { PaymentsSummaryDto } from './dto/payments-summary.dto.js';

// Money that leaves the drawer. Every other type is cash in (C21, C84).
const CASH_OUT = new Set<PaymentType>([
  PaymentType.DEPOSIT_REFUND,
  PaymentType.TECHNICIAN_PAYOUT,
  PaymentType.OWNER_PAYOUT,
]);

export interface PaymentRow {
  type: PaymentType;
  amount: number;
  recipientUserId?: number;
}

@Injectable()
export class PaymentService {
  constructor(private readonly prisma: PrismaService) { }

  // The only place that creates Payment rows. Called inside another module's transaction,
  // so the money and the status change succeed or fail together.
  async record(
    tx: Prisma.TransactionClient,
    bookingId: number | null,
    adminId: number,
    rows: PaymentRow[],
  ) {
    const data: Prisma.PaymentCreateManyInput[] = [];
    for (const row of rows) {
      const amount = roundCash(row.amount); // C84: each record rounded on its own to the nearest 5
      if (amount <= 0) continue;

      data.push({
        bookingId,
        recipientUserId: row.recipientUserId ?? null,
        type: row.type,
        amount,
        createdByAdminId: adminId,
      });
    }

    if (!data.length) return;

    await tx.payment.createMany({ data });
  }

  async findAll(q: FilterPaymentsDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 20;

    const where: Prisma.PaymentWhereInput = {
      type: q.type,
      bookingId: q.bookingId,
      recipientUserId: q.recipientUserId,
      ...this.dateRange(q.from, q.to),
    };

    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        select: paymentSelect,
        orderBy: { id: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
    ]);

    return { items, total, totalPages: Math.ceil(total / limit) };
  }

  // Cash drawer overview: what came in, what went out, and the net.
  async summary(q: PaymentsSummaryDto) {
    const groups = await this.prisma.payment.groupBy({
      by: ['type'],
      where: this.dateRange(q.from, q.to),
      _sum: { amount: true },
      _count: { _all: true },
    });

    const byType = groups.map((g) => ({
      type: g.type,
      count: g._count._all,
      amount: g._sum.amount ?? 0,
    }));
    const cashIn = sumBy(byType.filter((t) => !CASH_OUT.has(t.type)), (t) => t.amount);
    const cashOut = sumBy(byType.filter((t) => CASH_OUT.has(t.type)), (t) => t.amount);

    return { cashIn, cashOut, net: cashIn - cashOut, byType };
  }

  // What one user (owner or technician) received. Used by the owner's own page.
  async findPayouts(recipientUserId: number, type: PaymentType, page = 1, limit = 20) {
    const where: Prisma.PaymentWhereInput = { recipientUserId, type };

    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        select: { id: true, amount: true, createdAt: true },
        orderBy: { id: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
    ]);

    return { items, total, totalPages: Math.ceil(total / limit) };
  }

  private dateRange(from?: string, to?: string): Prisma.PaymentWhereInput {
    if (!from && !to) return {};

    const createdAt: { gte?: Date; lte?: Date } = {};
    if (from) createdAt.gte = new Date(from);
    if (to) createdAt.lte = new Date(to);
    return { createdAt };
  }
}