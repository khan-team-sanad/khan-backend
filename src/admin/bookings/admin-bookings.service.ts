import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  BookingStatus,
  CancelReason,
  DeliveryMethod,
  Prisma,
  ToolUnitStatus,
} from '../../generated/prisma/client.js';
import { serializableTransaction } from '../../common/utils/serializable-transaction.js';
import { roundToNearestTen, sumBy } from '../../booking/booking.pricing.js';
import { adminBookingDetailSelect, adminBookingListSelect } from './admin-bookings.select.js';
import { FilterAdminBookingsDto } from './dto/filter-admin-bookings.dto.js';
import { SetDriverDto } from './dto/set-driver.dto.js';
import { SwapUnitDto } from './dto/swap-unit.dto.js';

type BookingDetail = Prisma.BookingGetPayload<{ select: typeof adminBookingDetailSelect }>;

@Injectable()
export class AdminBookingsService {
  constructor(private readonly prisma: PrismaService) { }

  // ==================== Viewing ====================

  // GET /admin/bookings
  async findAll(q: FilterAdminBookingsDto) {
    const where: Prisma.BookingWhereInput = {
      status: q.status ?? { not: BookingStatus.INCART },
      ...(q.deliveryMethod && { deliveryMethod: q.deliveryMethod }),
      ...((q.from || q.to) && { confirmedAt: { gte: q.from, lte: q.to } }),
      ...(q.search && {
        OR: [
          { code: { contains: q.search, mode: 'insensitive' } },
          { customer: { phone: { contains: q.search } } },
          { customer: { firstName: { contains: q.search, mode: 'insensitive' } } },
          { customer: { lastName: { contains: q.search, mode: 'insensitive' } } },
        ],
      }),
    };

    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        select: adminBookingListSelect,
        orderBy: { confirmedAt: 'desc' },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      this.prisma.booking.count({ where }),
    ]);

    return {
      items: items.map((b) => ({ ...b, isOverdue: this.isOverdue(b) })),
      total,
      totalPages: Math.ceil(total / q.limit),
    };
  }

  // GET /admin/bookings/:id
  async findOne(id: number) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, status: { not: BookingStatus.INCART } },
      select: adminBookingDetailSelect,
    });

    if (!booking) {
      throw new NotFoundException('الحجز غير موجود');
    }

    return {
      ...booking,
      isOverdue: this.isOverdue(booking),
      amountDueAtHandover: this.amountDueAtHandover(booking),
    };
  }

  // ==================== Before handover ====================

  // PATCH /admin/bookings/:id/driver
  async setDriver(id: number, dto: SetDriverDto) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      select: { status: true, delivery: { select: { id: true } } },
    });

    if (!booking) {
      throw new NotFoundException('الحجز غير موجود');
    }
    if (booking.status !== BookingStatus.CONFIRMED && booking.status !== BookingStatus.ACTIVE) {
      throw new BadRequestException('لا يمكن تعيين سائق لهذا الحجز');
    }
    if (!booking.delivery) {
      throw new BadRequestException('هذا الحجز لا يتضمن توصيلاً أو استلاماً من العنوان');
    }

    await this.prisma.bookingDelivery.update({
      where: { bookingId: id },
      data: { driverName: dto.driverName, driverPhone: dto.driverPhone },
    });

    return this.findOne(id);
  }

  // PATCH /admin/bookings/:id/items/:itemId/unit
  // Replaces the planned unit with another free unit of the same tool (package lines: company units only).
  async swapUnit(bookingId: number, itemId: number, dto: SwapUnitDto) {
    await serializableTransaction(this.prisma, async (tx) => {
      const item = await tx.bookingItem.findFirst({
        where: { id: itemId, bookingId },
        select: {
          toolId: true,
          toolUnitId: true,
          packageId: true,
          booking: { select: { status: true } },
        },
      });

      if (!item) {
        throw new NotFoundException('العنصر غير موجود في هذا الحجز');
      }
      if (item.booking.status !== BookingStatus.CONFIRMED) {
        throw new BadRequestException('يمكن تبديل النسخة فقط قبل التسليم');
      }
      if (item.toolUnitId === dto.toolUnitId) {
        throw new BadRequestException('هذه النسخة مرتبطة بالعنصر مسبقاً');
      }

      const newUnit = await tx.toolUnit.findFirst({
        where: {
          id: dto.toolUnitId,
          toolId: item.toolId,
          status: ToolUnitStatus.AVAILABLE,
          ...(item.packageId && { ownerId: null }),
          bookingItems: {
            none: {
              booking: { status: BookingStatus.INCART, expiresAt: { gt: new Date() } },
            },
          },
        },
        select: { id: true },
      });

      if (!newUnit) {
        throw new BadRequestException(
          'النسخة المختارة غير متاحة أو لا تتبع نفس الأداة (الباقات تقبل نسخ الشركة فقط)',
        );
      }

      await tx.toolUnit.update({
        where: { id: newUnit.id },
        data: { status: ToolUnitStatus.RENTED },
      });
      await tx.toolUnit.updateMany({
        where: { id: item.toolUnitId!, status: ToolUnitStatus.RENTED },
        data: { status: ToolUnitStatus.AVAILABLE },
      });
      await tx.bookingItem.update({
        where: { id: itemId },
        data: { toolUnitId: newUnit.id },
      });
    });

    return this.findOne(bookingId);
  }

  // ==================== Cancelling ====================

  // PATCH /admin/bookings/:id/no-show
  markNoShow(adminId: number, id: number) {
    return this.cancelConfirmed(adminId, id, CancelReason.NO_SHOW);
  }

  // PATCH /admin/bookings/:id/cancel (delivery bookings only)
  async cancelDelivery(adminId: number, id: number) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      select: { deliveryMethod: true },
    });

    if (!booking) {
      throw new NotFoundException('الحجز غير موجود');
    }
    if (booking.deliveryMethod !== DeliveryMethod.DELIVERY) {
      throw new BadRequestException('الإلغاء لتعذّر التوصيل متاح فقط لحجوزات التوصيل');
    }

    return this.cancelConfirmed(adminId, id, CancelReason.DELIVERY_NOT_POSSIBLE);
  }

  // Only a CONFIRMED booking (not handed over yet) can be cancelled; its units go back to AVAILABLE.
  private async cancelConfirmed(adminId: number, id: number, reason: CancelReason) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.booking.updateMany({
        where: { id, status: BookingStatus.CONFIRMED },
        data: {
          status: BookingStatus.CANCELLED,
          cancelReason: reason,
          cancelledAt: new Date(),
          cancelledByUserId: adminId,
        },
      });

      if (count === 0) {
        throw new BadRequestException('يمكن إلغاء الحجز فقط قبل التسليم');
      }

      const items = await tx.bookingItem.findMany({
        where: { bookingId: id },
        select: { toolUnitId: true },
      });

      await tx.toolUnit.updateMany({
        where: { id: { in: items.map((i) => i.toolUnitId!) }, status: ToolUnitStatus.RENTED },
        data: { status: ToolUnitStatus.AVAILABLE },
      });
    });

    return this.findOne(id);
  }

  // ==================== Helpers ====================

  private isOverdue(booking: { status: BookingStatus; endTime: Date | null }) {
    return booking.status === BookingStatus.ACTIVE && !!booking.endTime && booking.endTime < new Date();
  }

  // What the customer pays at the counter: rent + deposit + protection + delivery/collection fees.
  private amountDueAtHandover(booking: BookingDetail) {
    return (
      booking.rentalTotal +
      sumBy(booking.bookingItems, (i) => roundToNearestTen(i.depositAmountAtBooking)) +
      sumBy(booking.bookingItems, (i) => i.protectionFeeAtBooking) +
      (booking.delivery?.deliveryAmount ?? 0) +
      (booking.delivery?.collectionAmount ?? 0)
    );
  }
}
