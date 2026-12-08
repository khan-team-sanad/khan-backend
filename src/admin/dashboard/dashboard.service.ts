import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BookingStatus } from '../../common/enums/booking_status.js';
import { PaymentType } from '../../common/enums/payment_type.js';
import { sumBy } from '../../booking/booking.pricing.js';
import { OwnerEarningService } from '../../owner-earning/owner-earning.service.js';
import { PaymentService } from '../../payment/payment.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TechnicianAssignmentService } from '../../technician-assignment/technician-assignment.service.js';
import { DashboardQueryDto } from './dto/dashboard-query.dto.js';

const MINUTE = 60_000;
const DEFAULT_ENDING_WITHIN_MINUTES = 60;
const TREND_MONTHS = 12;

const FINANCIAL_BARS = [
  { category: 'Rent Income', type: PaymentType.RENT },
  { category: 'Owner Payouts', type: PaymentType.OWNER_PAYOUT },
  { category: 'Technician Payouts', type: PaymentType.TECHNICIAN_PAYOUT },
  { category: 'Deposits Collected', type: PaymentType.DEPOSIT },
  { category: 'Deposits Refunded', type: PaymentType.DEPOSIT_REFUND },
] as const;

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly payments: PaymentService,
    private readonly technicians: TechnicianAssignmentService,
    private readonly owners: OwnerEarningService,
  ) {}

  async getDashboard(query: DashboardQueryDto) {
    const now = new Date();
    const endingWithinMinutes = query.endingWithinMinutes ?? DEFAULT_ENDING_WITHIN_MINUTES;
    const endsBy = new Date(now.getTime() + endingWithinMinutes * MINUTE);

    const [
      payments,
      technicianBalances,
      ownerBalances,
      openTechnicianRequests,
      endingSoon,
      overdue,
      activeNow,
      awaitingHandover,
      bookingTrends,
    ] = await Promise.all([
      this.payments.summary(query),
      this.technicians.getBalances(),
      this.owners.getBalances(),
      this.technicians.countOpenRequests(),
      this.prisma.booking.count({
        where: { status: BookingStatus.ACTIVE, endTime: { gte: now, lte: endsBy } },
      }),
      this.prisma.booking.count({
        where: { status: BookingStatus.ACTIVE, endTime: { lt: now } },
      }),
      this.prisma.booking.count({ where: { status: BookingStatus.ACTIVE } }),
      this.prisma.booking.count({ where: { status: BookingStatus.CONFIRMED } }),
      this.bookingTrends(now),
    ]);

    return {
      range: { from: query.from ?? null, to: query.to ?? null },
      summary: {
        cashIn: payments.cashIn,
        cashOut: payments.cashOut,
        net: payments.net,
        byType: payments.byType,
        payables: {
          ownerPending: sumBy(ownerBalances, (row) => row.pendingAmount),
          ownerPendingCount: sumBy(ownerBalances, (row) => row.pendingCount),
          technicianPending: sumBy(technicianBalances, (row) => row.pendingAmount),
          technicianPendingCount: sumBy(technicianBalances, (row) => row.pendingCount),
        },
        openTechnicianRequests,
        endingSoon,
        overdue,
        activeNow,
        awaitingHandover,
      },
      charts: {
        bookingTrends,
        financialBreakdown: this.financialBreakdown(payments.byType),
      },
    };
  }

  private financialBreakdown(byType: { type: string; amount: number }[]) {
    const amountOf = new Map(byType.map((row) => [row.type, row.amount]));
    return FINANCIAL_BARS.map((bar) => ({
      category: bar.category,
      amount: amountOf.get(bar.type) ?? 0,
    }));
  }

  private async bookingTrends(now: Date) {
    const timeZone = this.config.get<string>('BUSINESS_TIMEZONE', 'Asia/Damascus');
    const months = this.lastMonths(now, timeZone, TREND_MONTHS);
    const [startYear, startMonth] = months[0].split('-').map(Number);
    const rangeStart = this.zonedMonthStart(startYear, startMonth, timeZone);
    const rows = await this.prisma.booking.findMany({
      where: {
        OR: [{ confirmedAt: { gte: rangeStart } }, { startTime: { gte: rangeStart } }],
      },
      select: { confirmedAt: true, startTime: true },
    });

    const confirmedBookings = new Map(months.map((month) => [month, 0]));
    const handovers = new Map(months.map((month) => [month, 0]));
    for (const row of rows) {
      this.addMonth(confirmedBookings, row.confirmedAt, timeZone);
      this.addMonth(handovers, row.startTime, timeZone);
    }

    return months.map((month) => ({
      month,
      confirmedBookings: confirmedBookings.get(month) ?? 0,
      handovers: handovers.get(month) ?? 0,
    }));
  }

  private lastMonths(now: Date, timeZone: string, count: number) {
    const [year, month] = this.monthKey(now, timeZone).split('-').map(Number);
    const months: string[] = [];
    for (let i = count - 1; i >= 0; i--) {
      const cursor = new Date(Date.UTC(year, month - 1 - i, 1));
      months.push(
        `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`,
      );
    }
    return months;
  }

  private addMonth(counts: Map<string, number>, value: Date | null, timeZone: string) {
    if (!value) return;
    const month = this.monthKey(value, timeZone);
    if (!counts.has(month)) return;
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }

  private monthKey(date: Date, timeZone: string) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(date);
    const year = parts.find((part) => part.type === 'year')?.value;
    const month = parts.find((part) => part.type === 'month')?.value;
    return `${year}-${month}`;
  }

  private zonedMonthStart(year: number, month: number, timeZone: string) {
    const utcMidnight = new Date(Date.UTC(year, month - 1, 1));
    const firstOffset = this.timeZoneOffsetMs(utcMidnight, timeZone);
    const start = new Date(utcMidnight.getTime() - firstOffset);
    const secondOffset = this.timeZoneOffsetMs(start, timeZone);
    return secondOffset === firstOffset ? start : new Date(utcMidnight.getTime() - secondOffset);
  }

  private timeZoneOffsetMs(date: Date, timeZone: string) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(date);
    const value = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value ?? 0);
    const hour = value('hour') === 24 ? 0 : value('hour');
    const asUtc = Date.UTC(value('year'), value('month') - 1, value('day'), hour, value('minute'), value('second'));
    return asUtc - date.getTime();
  }
}
