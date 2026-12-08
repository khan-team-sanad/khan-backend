import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { EarningStatus } from '../common/enums/earning_status.js';
import { NotificationType } from '../common/enums/notification_type.js';
import { PaymentType } from '../common/enums/payment_type.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PaymentService } from '../payment/payment.service.js';
import { roundCash, sumBy } from '../booking/booking.pricing.js';

import { FilterMyEarningsDto } from './dto/filter-my-earnings.dto.js';
import { FilterEarningsAdminDto } from './dto/filter-earnings-admin.dto.js';
import { PayOwnerDto } from './dto/pay-owner.dto.js';
import { adminOwnerEarningSelect, ownerEarningSelect } from './owner-earning.select.js';

@Injectable()
export class OwnerEarningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payment: PaymentService,
    private readonly notifications: NotificationsService,
  ) {}

  // ───────────── Called by booking at handover (inside its transaction) ─────────────

  // Company copies earn nothing. Earning = line rent × the copy's rate, rent only (C60, C62, C63).
  async createForItems(
    tx: Prisma.TransactionClient,
    items: {
      id: number;
      priceAtBooking: number;
      toolUnit: { ownerId: number | null; ownerCommissionRate: Prisma.Decimal | null } | null;
    }[],
  ) {
    const data: Prisma.OwnerEarningCreateManyInput[] = [];
    for (const item of items) {
      const ownerId = item.toolUnit?.ownerId;
      if (!ownerId) continue;

      const rate = Number(item.toolUnit?.ownerCommissionRate ?? 0);
      data.push({
        ownerId,
        bookingItemId: item.id,
        amount: Math.round((item.priceAtBooking * rate) / 100), // exact; rounding happens on the payout (C84)
        commissionRateAtBooking: rate,
        status: EarningStatus.PENDING,
      });
    }

    if (data.length) await tx.ownerEarning.createMany({ data });
  }

  // ───────────── Owner: his own page ─────────────

  async getMyEarnings(ownerId: number, q: FilterMyEarningsDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 10;
    const where: Prisma.OwnerEarningWhereInput = { ownerId, ...(q.status && { status: q.status }) };

    const [rows, total] = await Promise.all([
      this.prisma.ownerEarning.findMany({
        where,
        select: ownerEarningSelect,
        orderBy: { id: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.ownerEarning.count({ where }),
    ]);

    return { items: rows.map((r) => this.toEarning(r)), total, totalPages: Math.ceil(total / limit) };
  }

  // How many times his copies were rented, what he earned, and what is still owed.
  async getMySummary(ownerId: number) {
    const groups = await this.prisma.ownerEarning.groupBy({
      by: ['status'],
      where: { ownerId },
      _sum: { amount: true },
      _count: { _all: true },
    });

    const of = (status: EarningStatus) => {
      const g = groups.find((x) => x.status === status);
      return { count: g?._count._all ?? 0, amount: g?._sum.amount ?? 0 };
    };
    const pending = of(EarningStatus.PENDING);
    const paid = of(EarningStatus.PAID);

    return {
      totalRentals: pending.count + paid.count,
      totalEarned: pending.amount + paid.amount,
      pending,
      paid,
    };
  }

  // The cash he already received (payments with his id).
  getMyPayouts(ownerId: number, page?: number, limit?: number) {
    return this.payment.findPayouts(ownerId, PaymentType.OWNER_PAYOUT, page, limit);
  }

  // ───────────── Admin ─────────────

  async getAllEarnings(q: FilterEarningsAdminDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 10;
    const where: Prisma.OwnerEarningWhereInput = {
      ...(q.ownerId && { ownerId: q.ownerId }),
      ...(q.status && { status: q.status }),
    };

    const [rows, total] = await Promise.all([
      this.prisma.ownerEarning.findMany({
        where,
        select: adminOwnerEarningSelect,
        orderBy: { id: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.ownerEarning.count({ where }),
    ]);

    return { items: rows.map((r) => this.toEarning(r)), total, totalPages: Math.ceil(total / limit) };
  }

  // Who is owed what: one row per owner with pending earnings.
  async getBalances() {
    const groups = await this.prisma.ownerEarning.groupBy({
      by: ['ownerId'],
      where: { status: EarningStatus.PENDING },
      _sum: { amount: true },
      _count: { _all: true },
    });

    const owners = await this.prisma.user.findMany({
      where: { id: { in: groups.map((g) => g.ownerId) } },
      select: { id: true, firstName: true, lastName: true, phone: true },
    });
    const byId = new Map(owners.map((o) => [o.id, o]));

    return groups.map((g) => ({
      owner: byId.get(g.ownerId)!,
      pendingCount: g._count._all,
      pendingAmount: g._sum.amount ?? 0,
    }));
  }

  // One transaction: mark the earnings PAID and record the cash movement (C59).
  async payOwner(adminId: number, dto: PayOwnerDto) {
    const result = await this.prisma.$transaction(async (tx) => {
      const earnings = await tx.ownerEarning.findMany({
        where: {
          ownerId: dto.ownerId,
          status: EarningStatus.PENDING,
          ...(dto.earningIds && { id: { in: dto.earningIds } }),
        },
        select: { id: true, amount: true },
      });

      if (!earnings.length) {
        throw new BadRequestException('لا توجد أرباح معلّقة لهذا المالك');
      }
      if (dto.earningIds && earnings.length !== new Set(dto.earningIds).size) {
        throw new BadRequestException('بعض الأرباح المحددة غير موجودة أو مدفوعة مسبقاً');
      }

      // Conditional update: a second click on the same earnings updates nothing, so nobody is paid twice.
      const { count } = await tx.ownerEarning.updateMany({
        where: { id: { in: earnings.map((e) => e.id) }, status: EarningStatus.PENDING },
        data: { status: EarningStatus.PAID, paidAt: new Date() },
      });
      if (count !== earnings.length) {
        throw new ConflictException('تغيّرت حالة بعض الأرباح، أعد المحاولة');
      }

      const total = sumBy(earnings, (e) => e.amount);
      await this.payment.record(tx, null, adminId, [
        { type: PaymentType.OWNER_PAYOUT, amount: total, recipientUserId: dto.ownerId },
      ]);

      return {
        ownerId: dto.ownerId,
        earningsPaid: count,
        earningsTotal: total,
        paidAmount: roundCash(total), // the cash handed over, rounded once (C84)
      };
    });

    if (result.paidAmount > 0) {
      await this.notifications.createNotification(dto.ownerId, {
        type: NotificationType.PAYOUT_RECORDED,
        title: 'تم تسجيل الدفعة',
        message: `تم تسجيل دفعة بقيمة ${result.paidAmount} لحسابك.`,
        data: {
          recipientUserId: dto.ownerId,
          paymentType: PaymentType.OWNER_PAYOUT,
          amount: result.paidAmount,
          earningsPaid: result.earningsPaid,
        },
      });
    }

    return result;
  }

  // Prisma returns Decimal as an object, so send the rate as a plain number.
  private toEarning<T extends { commissionRateAtBooking: Prisma.Decimal }>(row: T) {
    return { ...row, commissionRateAtBooking: Number(row.commissionRateAtBooking) };
  }
}