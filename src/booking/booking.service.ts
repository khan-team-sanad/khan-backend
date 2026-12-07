import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { BookingStatus } from '../common/enums/booking_status.js';
import { CancelReason } from '../common/enums/cancel_reason.js';
import { TechnicianAssignmentStatus } from '../common/enums/technician_assignment_status.js';
import { ToolUnitStatus } from '../common/enums/toolUnit_status.js';
import { FilterMyBookingsDto } from './dto/request/customer/filter-my-bookings.dto.js';
import { BookingConfigService } from './booking-config.service.js';
import { bookingDetailSelect, bookingListSelect, deliverySelect } from './booking.select.js';
import { handoverStatusMessage, serializeDelivery } from './booking.pricing.js';

@Injectable()
export class BookingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: BookingConfigService,
  ) {}

  async getMyBookings(customerId: number, query: FilterMyBookingsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where: Prisma.BookingWhereInput = {
      customerId,
      status: { not: BookingStatus.INCART, ...(query.status && { equals: query.status }) },
    };

    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        select: {
          ...bookingListSelect,
          deliveryMethod: true,
          delivery: { select: { driverName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.booking.count({ where }),
    ]);

    return {
      items: items.map(({ delivery, ...booking }) => ({
        ...booking,
        statusMessage: handoverStatusMessage({ ...booking, delivery }),
      })),
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getBookingDetails(customerId: number, bookingId: number) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, customerId, status: { not: BookingStatus.INCART } },
      select: {
        ...bookingDetailSelect,
        delivery: { select: { ...deliverySelect, driverName: true } },
      },
    });

    if (!booking) {
      throw new NotFoundException('الحجز غير موجود');
    }

    const canSelfCancel = booking.status === BookingStatus.CONFIRMED && !!booking.confirmedAt;
    return {
      ...booking,
      delivery: customerDelivery(booking.delivery),
      statusMessage: handoverStatusMessage(booking),
      selfCancelDeadline: canSelfCancel ? this.config.cancelDeadline(booking.confirmedAt!) : null,
    };
  }

  async cancelBooking(customerId: number, bookingId: number) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, customerId },
      select: {
        status: true,
        confirmedAt: true,
        bookingItems: { select: { toolUnitId: true } },
      },
    });

    if (!booking) {
      throw new NotFoundException('الحجز غير موجود');
    }
    if (booking.status !== BookingStatus.CONFIRMED || !booking.confirmedAt) {
      throw new BadRequestException('لا يمكن إلغاء هذا الحجز');
    }
    if (new Date() > this.config.cancelDeadline(booking.confirmedAt)) {
      throw new BadRequestException(
        `انتهت مهلة الإلغاء الذاتي (${this.config.cancelWindowMinutes} دقيقة)، يرجى التواصل مع الإدارة`,
      );
    }

    const unitIds = booking.bookingItems.map((i) => i.toolUnitId!);

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.booking.updateMany({
        where: { id: bookingId, status: BookingStatus.CONFIRMED },
        data: {
          status: BookingStatus.CANCELLED,
          cancelReason: CancelReason.CUSTOMER_REQUEST,
          cancelledAt: new Date(),
          cancelledByUserId: customerId,
        },
      });

      if (count === 0) {
        throw new BadRequestException('لا يمكن إلغاء هذا الحجز');
      }

      await tx.toolUnit.updateMany({
        where: { id: { in: unitIds }, status: ToolUnitStatus.RENTED },
        data: { status: ToolUnitStatus.AVAILABLE },
      });

      // Any cancel closes the technician request in the same step (C42).
      await tx.technicianAssignment.updateMany({
        where: {
          bookingId,
          status: { in: [TechnicianAssignmentStatus.OPEN, TechnicianAssignmentStatus.ACCEPTED] },
        },
        data: { status: TechnicianAssignmentStatus.CANCELLED },
      });
    });

    return this.getBookingDetails(customerId, bookingId);
  }
}

function customerDelivery<T extends { driverName?: string | null }>(delivery: T | null) {
  if (!delivery) return null;
  const { driverName: _driverName, ...rest } = delivery;
  return serializeDelivery(rest);
}
