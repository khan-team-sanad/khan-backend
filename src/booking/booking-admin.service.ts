import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { BookingStatus } from '../common/enums/booking_status.js';
import { NotificationType } from '../common/enums/notification_type.js';
import { CancelReason } from '../common/enums/cancel_reason.js';
import { DamageLevel } from '../common/enums/damage_Level.js';
import { DeliveryMethod } from '../common/enums/delivery_method.js';
import { PaymentType } from '../common/enums/payment_type.js';
import { ReturnMethod } from '../common/enums/return_method.js';
import { TechnicianAssignmentStatus } from '../common/enums/technician_assignment_status.js';
import { ToolUnitStatus } from '../common/enums/toolUnit_status.js';
import { BookingConfigService } from './booking-config.service.js';
import { PaymentService } from '../payment/payment.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { TechnicianAssignmentService } from '../technician-assignment/technician-assignment.service.js';
import { OwnerEarningService } from '../owner-earning/owner-earning.service.js';
import { serializableTransaction } from '../common/utils/serializable-transaction.js';
import { computeReturnTotals, rentalEndTime, roundCash, sumBy } from './booking.pricing.js';
import { adminBookingDetailSelect, adminBookingListSelect } from './booking.select.js';
import { SetDriverDto } from './dto/request/admin/set-driver.dto.js';
import { FilterBookingsAdminDto } from './dto/request/admin/filter-bookings-admin.dto.js';
import { HandoverBookingDto } from './dto/request/admin/handover-booking.dto.js';
import { MarkItemLostDto, ReturnBookingDto } from './dto/request/admin/return-booking.dto.js';
import { AdminCancelBookingDto } from './dto/request/admin/admin-cancel-booking.dto.js';
import { SwapUnitDto } from './dto/request/admin/swap-unit.dto.js';

export const INSPECTIONS_FOLDER = 'inspections';

const MINUTE = 60_000;

const CANCEL_REASON_MESSAGE: Record<
  Exclude<CancelReason, typeof CancelReason.CUSTOMER_REQUEST>,
  string
> = {
  [CancelReason.NO_SHOW]: 'سبب الإلغاء: عدم الحضور.',
  [CancelReason.TOOL_UNAVAILABLE]: 'سبب الإلغاء: الأداة غير متاحة.',
  [CancelReason.DELIVERY_NOT_POSSIBLE]: 'سبب الإلغاء: تعذّر التوصيل.',
};

type ReturnSettlement = {
  customerId: number;
  lateFee: number;
  depositKept: number;
};

// An unfinished request. Cancel closes it. A completed job is settled at return, not here.
const OPEN_TECHNICIAN_STATUSES: TechnicianAssignmentStatus[] = [
  TechnicianAssignmentStatus.OPEN,
  TechnicianAssignmentStatus.ACCEPTED,
];

type BookingDetail = Prisma.BookingGetPayload<{ select: typeof adminBookingDetailSelect }>;

@Injectable()
export class BookingAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: BookingConfigService,
    private readonly payment: PaymentService,
    private readonly ownerEarning: OwnerEarningService,
    private readonly notifications: NotificationsService,
    private readonly technicianAssignments: TechnicianAssignmentService,
  ) {}

  // ───────────────────────── Queries ─────────────────────────

  async getAllBookings(q: FilterBookingsAdminDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 10;
    const now = new Date();

    const where: Prisma.BookingWhereInput = {
      status: q.status ?? { not: BookingStatus.INCART },
    };

    if (q.deliveryMethod) {
      where.deliveryMethod = q.deliveryMethod;
    }

    if (q.from || q.to) {
      where.confirmedAt = { gte: q.from, lte: q.to };
    }

    if (q.search) {
      where.OR = [
        { code: { contains: q.search, mode: 'insensitive' } },
        { customer: { phone: { contains: q.search } } },
        { customer: { firstName: { contains: q.search, mode: 'insensitive' } } },
        { customer: { lastName: { contains: q.search, mode: 'insensitive' } } },
      ];
    }

    // These two replace status. Overdue wins when both are sent.
    if (q.overdue) {
      where.status = BookingStatus.ACTIVE;
      where.endTime = { lt: now };
    } else if (q.endingWithinMinutes) {
      const endsBy = new Date(now.getTime() + q.endingWithinMinutes * MINUTE);
      where.status = BookingStatus.ACTIVE;
      where.endTime = { gte: now, lte: endsBy };
    }

    const [rows, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        select: adminBookingListSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.booking.count({ where }),
    ]);

    const noShows = await this.noShowCounts(rows.map((r) => r.customerId));

    return {
      items: rows.map((r) => ({
        ...r,
        isOverdue: this.isOverdue(r),
        noShowCount: noShows.get(r.customerId) ?? 0,
      })),
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getBookingById(bookingId: number) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, status: { not: BookingStatus.INCART } },
      select: adminBookingDetailSelect,
    });
    if (!booking) throw new NotFoundException('الحجز غير موجود');

    const noShows = await this.noShowCounts([booking.customer.id]);

    return {
      ...booking,
      isOverdue: this.isOverdue(booking),
      noShowCount: noShows.get(booking.customer.id) ?? 0,
      amountDueAtHandover: this.amountDueAtHandover(booking),
    };
  }

  // ───────────────────────── Before handover ─────────────────────────

  async setDriver(bookingId: number, dto: SetDriverDto) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: { status: true, delivery: { select: { id: true } } },
    });

    if (!booking) throw new NotFoundException('الحجز غير موجود');
    if (booking.status !== BookingStatus.CONFIRMED && booking.status !== BookingStatus.ACTIVE) {
      throw new BadRequestException('لا يمكن تعيين سائق لهذا الحجز');
    }
    if (!booking.delivery) {
      throw new BadRequestException('هذا الحجز لا يتضمن توصيلاً أو استلاماً عبر السائق');
    }

    // C58: the driver is plain text on the booking, not a user of the system.
    await this.prisma.bookingDelivery.update({
      where: { bookingId },
      data: { driverName: dto.driverName, driverPhone: dto.driverPhone },
    });

    return this.getBookingById(bookingId);
  }

  // Replaces the planned copy before handover (C101). Handover can also swap inline.
  async swapUnit(bookingId: number, itemId: number, dto: SwapUnitDto) {
    await serializableTransaction(this.prisma, async (tx) => {
      const item = await tx.bookingItem.findFirst({
        where: { id: itemId, bookingId },
        select: { toolId: true, toolUnitId: true, packageId: true, booking: { select: { status: true } } },
      });

      if (!item) throw new NotFoundException('العنصر غير موجود في هذا الحجز');
      if (item.booking.status !== BookingStatus.CONFIRMED) {
        throw new BadRequestException('يمكن تبديل النسخة فقط قبل التسليم');
      }
      if (item.toolUnitId === dto.toolUnitId) {
        throw new BadRequestException('هذه النسخة مرتبطة بالعنصر مسبقاً');
      }

      await this.swapItemUnit(tx, { id: itemId, ...item }, dto.toolUnitId);
    });

    return this.getBookingById(bookingId);
  }

  // ───────────────────────── Handover ─────────────────────────

  // One photo per line (C69). Starts the rental clock (C99), records the cash collected (C3, C84)
  // and the owners' earnings for the copies really handed over (C76).
  async handoverBooking(
    adminId: number,
    bookingId: number,
    dto: HandoverBookingDto,
    files: Express.Multer.File[],
  ) {
    let customerId: number;
    try {
      this.config.assertBusinessHours();

      const booking = await this.prisma.booking.findUnique({
        where: { id: bookingId },
        select: {
          customerId: true,
          status: true,
          rentalType: true,
          duration: true,
          rentalTotal: true,
          delivery: { select: { deliveryAmount: true, collectionAmount: true } },
          technicianAssignment: { select: { technicianFee: true, status: true } },
          bookingItems: {
            select: {
              id: true,
              toolId: true,
              toolUnitId: true,
              packageId: true,
              depositAmountAtBooking: true,
              protectionFeeAtBooking: true,
            },
            orderBy: { id: 'asc' },
          },
        },
      });

      if (!booking) throw new NotFoundException('الحجز غير موجود');
      customerId = booking.customerId;
      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new BadRequestException('يمكن تسليم الحجوزات المؤكدة فقط');
      }

      this.assertCoversAllItems(booking.bookingItems.map((i) => i.id), dto.items.map((i) => i.bookingItemId));
      if (!files || files.length !== dto.items.length) {
        throw new BadRequestException('يجب إرفاق صورة واحدة لكل عنصر وبنفس ترتيب items');
      }

      const now = new Date();
      const endTime = rentalEndTime(now, booking.rentalType, booking.duration);
      const lines = new Map(booking.bookingItems.map((i) => [i.id, i]));

      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.booking.updateMany({
          where: { id: bookingId, status: BookingStatus.CONFIRMED },
          data: { status: BookingStatus.ACTIVE, startTime: now, endTime },
        });
        if (count === 0) throw new ConflictException('تم تسليم هذا الحجز أو تغيّرت حالته');

        const usedUnits = new Set<number>();
        for (const [index, input] of dto.items.entries()) {
          const item = lines.get(input.bookingItemId)!;
          let unitId = item.toolUnitId!;

          if (input.toolUnitId && input.toolUnitId !== unitId) {
            await this.swapItemUnit(tx, item, input.toolUnitId);
            unitId = input.toolUnitId;
          }

          if (usedUnits.has(unitId)) {
            throw new BadRequestException('لا يمكن تسليم النسخة نفسها لسطرين');
          }
          usedUnits.add(unitId);

          await tx.inspection.create({
            data: {
              bookingItemId: item.id,
              handoverImageUrl: this.fileUrl(files[index]),
              handoverNotes: input.notes ?? null,
              handoverAdminId: adminId,
              handoverAt: now,
            },
          });
        }

        // Read the lines after the swaps, so the earning goes to the copy really handed over.
        const finalItems = await tx.bookingItem.findMany({
          where: { bookingId },
          select: {
            id: true,
            priceAtBooking: true,
            toolUnit: { select: { ownerId: true, ownerCommissionRate: true } },
          },
        });
        await this.ownerEarning.createForItems(tx, finalItems);

        const depositTotal = sumBy(booking.bookingItems, (i) => i.depositAmountAtBooking);
        const protectionTotal = sumBy(booking.bookingItems, (i) => i.protectionFeeAtBooking);
        const deliveryFee = booking.delivery?.deliveryAmount ?? 0;
        const collectionFee = booking.delivery?.collectionAmount ?? 0;

        // C108: the technician fee is not collected at handover. It is collected at return, and only if the job was completed.
        await this.payment.record(tx, bookingId, adminId, [
          { type: PaymentType.RENT, amount: booking.rentalTotal },
          { type: PaymentType.DEPOSIT, amount: depositTotal },
          { type: PaymentType.PROTECTION_FEE, amount: protectionTotal },
          { type: PaymentType.DELIVERY_FEE, amount: deliveryFee },
          { type: PaymentType.COLLECTION_FEE, amount: collectionFee },
        ]);
      });
    } catch (error) {
      this.deleteFiles(files);
      throw error;
    }

    await this.notifications.createNotification(customerId, {
      type: NotificationType.HANDOVER_COMPLETED,
      title: 'بدأ الإيجار!',
      message: 'تم تسليم الأدوات بنجاح، وبدأت مدة الإيجار الخاصة بحجزك الآن.',
      data: { bookingId },
    });
    await this.technicianAssignments.publishVisibleRequests({ bookingId });

    return this.getBookingById(bookingId);
    
  }

  // ───────────────────────── Return ─────────────────────────

  // Every copy still out comes back in this call, at one return time.
  async returnBooking(
    adminId: number,
    bookingId: number,
    dto: ReturnBookingDto,
    files: Express.Multer.File[],
  ) {
    let lines: {
      bookingItemId: number;
      lateHours: number;
      lateFee: number;
      depositRefunded: number;
      depositKept: boolean;
    }[] = [];
    let closed: ReturnSettlement | null = null;

    try {
      const booking = await this.prisma.booking.findUnique({
        where: { id: bookingId },
        select: {
          status: true,
          startTime: true,
          endTime: true,
          returnMethod: true,
          bookingItems: {
            where: { actualReturnTime: null },
            select: {
              id: true,
              toolUnitId: true,
              depositAmountAtBooking: true,
              protectionFeeAtBooking: true,
              dailyPriceAtBooking: true,
              inspection: { select: { id: true } },
            },
            orderBy: { id: 'asc' },
          },
        },
      });

      if (!booking) throw new NotFoundException('الحجز غير موجود');
      if (booking.status !== BookingStatus.ACTIVE || !booking.endTime) {
        throw new BadRequestException('يمكن إرجاع الحجوزات المسلَّمة فقط');
      }
      if (booking.bookingItems.length === 0) throw new BadRequestException('تم إرجاع هذا الحجز مسبقاً');
      if (booking.bookingItems.some((item) => !item.inspection)) {
        throw new BadRequestException('يمكن إرجاع الحجوزات المسلَّمة فقط');
      }

      this.assertCoversAllItems(
        booking.bookingItems.map((item) => item.id),
        dto.items.map((item) => item.bookingItemId),
      );
      if (!files || files.length !== dto.items.length) {
        throw new BadRequestException('يجب إرفاق صورة واحدة لكل عنصر وبنفس ترتيب items');
      }

      const returnTime = this.resolveReturnTime(dto, booking);
      this.config.assertBusinessHours(returnTime);

      const byId = new Map(booking.bookingItems.map((item) => [item.id, item]));
      const ordered = dto.items.map((input) => ({ item: byId.get(input.bookingItemId)!, input }));
      const charges = computeReturnTotals(
        ordered.map(({ item, input }) => ({
          depositAmountAtBooking: item.depositAmountAtBooking,
          protectionFeeAtBooking: item.protectionFeeAtBooking,
          dailyPriceAtBooking: item.dailyPriceAtBooking,
          damageLevel: input.damageLevel,
        })),
        booking.endTime,
        ordered.map(() => returnTime),
        this.config.lateGraceMinutes,
      );

      closed = await this.prisma.$transaction(async (tx) => {
        for (const [index, { item, input }] of ordered.entries()) {
          const charge = charges.lines[index];
          const { count } = await tx.bookingItem.updateMany({
            where: { id: item.id, actualReturnTime: null },
            data: { damageLevel: input.damageLevel, actualReturnTime: returnTime, lateFee: charge.lateFee },
          });
          if (count === 0) throw new ConflictException('تم إرجاع هذا العنصر مسبقاً');

          await tx.inspection.update({
            where: { bookingItemId: item.id },
            data: {
              returnImageUrl: this.fileUrl(files[index]),
              returnNotes: input.notes ?? null,
              returnAdminId: adminId,
              returnAt: new Date(),
            },
          });

          await tx.toolUnit.updateMany({
            where: { id: item.toolUnitId!, status: ToolUnitStatus.RENTED },
            data: {
              status:
                input.damageLevel === DamageLevel.MAJOR
                  ? ToolUnitStatus.MAINTENANCE
                  : ToolUnitStatus.AVAILABLE,
            },
          });
        }

        return this.closeIfAllReturned(tx, bookingId, adminId);
      });

      lines = ordered.map(({ item }, index) => {
        const charge = charges.lines[index];
        return {
          bookingItemId: item.id,
          lateHours: charge.lateHours,
          lateFee: roundCash(charge.lateFee),
          depositRefunded: charge.depositKept ? 0 : roundCash(item.depositAmountAtBooking),
          depositKept: charge.depositKept,
        };
      });
    } catch (error) {
      this.deleteFiles(files);
      throw error;
    }

    if (closed) await this.notifyBookingReturned(bookingId, closed);

    return { lines, booking: await this.getBookingById(bookingId) };
                                                                                                                                                  }

  // A copy that will never come back (C25, C26, C63): the deposit is kept as the maximum liability,
  // the copy becomes LOST, and the case continues outside the system with the saved evidence.
  async markItemLost(
    adminId: number,
    bookingId: number,
    itemId: number,
    dto: MarkItemLostDto,
    image?: Express.Multer.File,
  ) {
    let closed: ReturnSettlement | null = null;
    try {
      const item = await this.findOpenItem(bookingId, itemId);
      const now = new Date();

      closed = await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.bookingItem.updateMany({
          where: { id: itemId, actualReturnTime: null },
          data: { damageLevel: DamageLevel.MAJOR, actualReturnTime: now, lateFee: 0 },
        });
        if (count === 0) throw new ConflictException('تم إغلاق هذا العنصر مسبقاً');

        await tx.inspection.update({
          where: { bookingItemId: itemId },
          data: {
            returnImageUrl: image ? this.fileUrl(image) : null,
            returnNotes: `LOST: ${dto.notes}`,
            returnAdminId: adminId,
            returnAt: now,
          },
        });

        await tx.toolUnit.updateMany({
          where: { id: item.toolUnitId!, status: ToolUnitStatus.RENTED },
          data: { status: ToolUnitStatus.LOST },
        });

        return this.closeIfAllReturned(tx, bookingId, adminId);
      });
    } catch (error) {
      this.deleteFiles([image]);
      throw error;
    }

    if (closed) await this.notifyBookingReturned(bookingId, closed);

    return this.getBookingById(bookingId);
  }

  // ───────────────────────── Cancel / no-show ─────────────────────────

  // C37, C40: the customer never came. Recorded as CANCELLED with reason NO_SHOW.
  markNoShow(adminId: number, bookingId: number) {
    return this.cancelByAdmin(adminId, bookingId, CancelReason.NO_SHOW);
  }

  async adminCancelBooking(adminId: number, bookingId: number, dto: AdminCancelBookingDto) {
    if (dto.cancelReason === CancelReason.DELIVERY_NOT_POSSIBLE) {
      const booking = await this.prisma.booking.findUnique({
        where: { id: bookingId },
        select: { deliveryMethod: true },
      });
      if (booking && booking.deliveryMethod !== DeliveryMethod.DELIVERY) {
        throw new BadRequestException('الإلغاء لتعذّر التوصيل متاح فقط لحجوزات التوصيل');
      }
    }

    return this.cancelByAdmin(adminId, bookingId, dto.cancelReason);
  }

  // ───────────────────────── Private helpers ─────────────────────────

  // Only a CONFIRMED booking (before handover) can be cancelled. The copies go back to AVAILABLE
  // at once (C40) and the technician request is closed in the same step (C42).
  private async cancelByAdmin(adminId: number, bookingId: number, reason: CancelReason) {
    const customerId = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.booking.updateMany({
        where: { id: bookingId, status: BookingStatus.CONFIRMED },
        data: {
          status: BookingStatus.CANCELLED,
          cancelReason: reason,
          cancelledAt: new Date(),
          cancelledByUserId: adminId,
        },
      });
      if (count === 0) throw new BadRequestException('يمكن إلغاء الحجز فقط قبل التسليم');

      const items = await tx.bookingItem.findMany({
        where: { bookingId },
        select: { toolUnitId: true },
      });

      await tx.toolUnit.updateMany({
        where: {
          id: { in: items.map((i) => i.toolUnitId).filter((id): id is number => id !== null) },
          status: ToolUnitStatus.RENTED,
        },
        data: { status: ToolUnitStatus.AVAILABLE },
      });

      await tx.technicianAssignment.updateMany({
        where: { bookingId, status: { in: OPEN_TECHNICIAN_STATUSES } },
        data: { status: TechnicianAssignmentStatus.CANCELLED },
      });

      if (reason === CancelReason.CUSTOMER_REQUEST) return null;

      const booking = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        select: { customerId: true },
      });
      return booking.customerId;
    });

    if (customerId !== null && reason !== CancelReason.CUSTOMER_REQUEST) {
      await this.notifications.createNotification(customerId, {
        type: NotificationType.BOOKING_CANCELLED,
        title: 'تم إلغاء الحجز',
        message: CANCEL_REASON_MESSAGE[reason],
        data: { bookingId, cancelReason: reason },
      });
    }

    return this.getBookingById(bookingId);
  }

  // The new copy must be free, of the same tool, and a company copy for package lines (C12, C101).
  private async swapItemUnit(
    tx: Prisma.TransactionClient,
    item: { id: number; toolId: number; toolUnitId: number | null; packageId: number | null },
    newUnitId: number,
  ) {
    const unit = await tx.toolUnit.findFirst({
      where: {
        id: newUnitId,
        bookingItems: {
          none: { booking: { status: BookingStatus.INCART, expiresAt: { gt: new Date() } } },
        },
      },
      select: { toolId: true, ownerId: true },
    });
    if (!unit || unit.toolId !== item.toolId) {
      throw new BadRequestException('النسخة المختارة غير متاحة أو لا تتبع الأداة نفسها');
    }
    if (item.packageId && unit.ownerId) {
      throw new BadRequestException('سطور الباقات تُسلَّم بنسخ الشركة فقط');
    }

    const { count } = await tx.toolUnit.updateMany({
      where: { id: newUnitId, status: ToolUnitStatus.AVAILABLE },
      data: { status: ToolUnitStatus.RENTED },
    });
    if (count === 0) throw new ConflictException('النسخة المختارة غير متاحة');

    await tx.toolUnit.updateMany({
      where: { id: item.toolUnitId!, status: ToolUnitStatus.RENTED },
      data: { status: ToolUnitStatus.AVAILABLE },
    });
    await tx.bookingItem.update({ where: { id: item.id }, data: { toolUnitId: newUnitId } });
  }

  // A line of an ACTIVE booking that was handed over and is not closed yet.
  private async findOpenItem(bookingId: number, itemId: number) {
    const item = await this.prisma.bookingItem.findFirst({
      where: { id: itemId, bookingId },
      select: {
        toolUnitId: true,
        dailyPriceAtBooking: true,
        depositAmountAtBooking: true,
        protectionFeeAtBooking: true,
        actualReturnTime: true,
        inspection: { select: { id: true } },
        booking: { select: { status: true, startTime: true, endTime: true, returnMethod: true } },
      },
    });

    if (!item) throw new NotFoundException('العنصر غير موجود في هذا الحجز');
    if (item.booking.status !== BookingStatus.ACTIVE || !item.inspection) {
      throw new BadRequestException('يمكن إرجاع عناصر الحجوزات المسلَّمة فقط');
    }
    if (item.actualReturnTime) throw new BadRequestException('تم إرجاع هذا العنصر مسبقاً');

    return item;
  }

  // The last open line closes the booking. A second close finds it already RETURNED and writes nothing.
  private async closeIfAllReturned(
    tx: Prisma.TransactionClient,
    bookingId: number,
    adminId: number,
  ): Promise<ReturnSettlement | null> {
    const stillOut = await tx.bookingItem.count({ where: { bookingId, actualReturnTime: null } });
    if (stillOut !== 0) return null;

    const { count } = await tx.booking.updateMany({
      where: { id: bookingId, status: BookingStatus.ACTIVE },
      data: { status: BookingStatus.RETURNED },
    });
    if (count !== 1) return null;

    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      select: {
        customerId: true,
        endTime: true,
        bookingItems: {
          select: {
            depositAmountAtBooking: true,
            protectionFeeAtBooking: true,
            dailyPriceAtBooking: true,
            damageLevel: true,
            actualReturnTime: true,
          },
        },
      },
    });
    if (!booking?.endTime || booking.bookingItems.some((item) => !item.damageLevel || !item.actualReturnTime)) {
      throw new BadRequestException('لا يمكن تسوية الحجز قبل إغلاق كل النسخ');
    }

    const totals = computeReturnTotals(
      booking.bookingItems.map((item) => ({
        depositAmountAtBooking: item.depositAmountAtBooking,
        protectionFeeAtBooking: item.protectionFeeAtBooking,
        dailyPriceAtBooking: item.dailyPriceAtBooking,
        damageLevel: item.damageLevel!,
      })),
      booking.endTime,
      booking.bookingItems.map((item) => item.actualReturnTime!),
      this.config.lateGraceMinutes,
    );
    if (totals.refundTotal > totals.depositTotal) {
      throw new BadRequestException('مبلغ الاسترداد يتجاوز الوديعة المحصّلة');
    }

    const technicianFee = await this.technicianFeeOnReturn(tx, bookingId);
    await this.payment.record(tx, bookingId, adminId, [
      { type: PaymentType.LATE_FEE, amount: totals.lateTotal },
      { type: PaymentType.TECHNICIAN_FEE, amount: technicianFee },
      { type: PaymentType.DEPOSIT_REFUND, amount: totals.refundTotal },
    ]);

    const lateFee = roundCash(totals.lateTotal);
    const depositRefunded = roundCash(totals.refundTotal);
    return {
      customerId: booking.customerId,
      lateFee,
      depositKept: Math.max(0, totals.depositTotal - depositRefunded),
    };
  }

  private notifyBookingReturned(bookingId: number, settlement: ReturnSettlement) {
    const parts = ['تم إرجاع الأدوات بنجاح.'];
    if (settlement.lateFee > 0) parts.push(`رسوم التأخير: ${settlement.lateFee}.`);
    if (settlement.depositKept > 0) parts.push(`الوديعة المحتجزة: ${settlement.depositKept}.`);

    return this.notifications.createNotification(settlement.customerId, {
      type: NotificationType.BOOKING_RETURNED,
      title: 'تم إرجاع الحجز',
      message: parts.join(' '),
      data: {
        bookingId,
        lateFee: settlement.lateFee,
        depositKept: settlement.depositKept,
      },
    });
  }

  // Completed work is charged once, in the same record as the late fee and the deposit refund.
  // Any other open request is cancelled and adds nothing.
  private async technicianFeeOnReturn(tx: Prisma.TransactionClient, bookingId: number) {
    const assignment = await tx.technicianAssignment.findUnique({
      where: { bookingId },
      select: { id: true, status: true, technicianFee: true },
    });
    if (!assignment) return 0;

    if (assignment.status === TechnicianAssignmentStatus.COMPLETED) {
      return assignment.technicianFee;
    }

    if (
      assignment.status === TechnicianAssignmentStatus.OPEN ||
      assignment.status === TechnicianAssignmentStatus.ACCEPTED
    ) {
      await tx.technicianAssignment.update({
        where: { id: assignment.id },
        data: { status: TechnicianAssignmentStatus.CANCELLED },
      });
    }

    return 0;
  }

  // Self returns happen now. For COLLECTION the admin enters the driver's pickup time (C53).
  private resolveReturnTime(
    dto: { actualReturnTime?: Date },
    booking: { startTime: Date | null; returnMethod: ReturnMethod },
  ) {
    if (!dto.actualReturnTime) return new Date();

    if (booking.returnMethod !== ReturnMethod.COLLECTION) {
      throw new BadRequestException('يُحدَّد وقت الإرجاع يدوياً فقط عند الاستلام عبر السائق');
    }
    if (dto.actualReturnTime > new Date() || dto.actualReturnTime < booking.startTime!) {
      throw new BadRequestException('وقت الإرجاع يجب أن يكون بين وقت التسليم والآن');
    }

    return dto.actualReturnTime;
  }

  // The request must list every line of the booking, once.
  private assertCoversAllItems(expectedIds: number[], sentIds: number[]) {
    const expected = new Set(expectedIds);
    const valid =
      sentIds.length === expected.size &&
      new Set(sentIds).size === sentIds.length &&
      sentIds.every((id) => expected.has(id));

    if (!valid) throw new BadRequestException('يجب إرسال كل عناصر الحجز مرة واحدة فقط في items');
  }

  // C42: no-show history is calculated from the bookings, one query for many customers.
  private async noShowCounts(customerIds: number[]) {
    const counts = await this.prisma.booking.groupBy({
      by: ['customerId'],
      where: { customerId: { in: customerIds }, cancelReason: CancelReason.NO_SHOW },
      _count: { _all: true },
    });
    return new Map(counts.map((c) => [c.customerId, c._count._all]));
  }

  private isOverdue(booking: { status: BookingStatus; endTime: Date | null }) {
    return booking.status === BookingStatus.ACTIVE && !!booking.endTime && booking.endTime < new Date();
  }

  // What the customer pays at the counter, each movement rounded on its own like its Payment row.
  private amountDueAtHandover(booking: BookingDetail) {
    const amounts = [
      booking.rentalTotal,
      sumBy(booking.bookingItems, (i) => i.depositAmountAtBooking),
      sumBy(booking.bookingItems, (i) => i.protectionFeeAtBooking),
      booking.delivery?.deliveryAmount ?? 0,
      booking.delivery?.collectionAmount ?? 0,
    ];

    let total = 0;
    for (const amount of amounts) {
      total += roundCash(amount);
    }
    return total;
  }

  private fileUrl(file: Express.Multer.File) {
    return `uploads/${INSPECTIONS_FOLDER}/${file.filename}`;
  }

  private deleteFiles(files?: (Express.Multer.File | undefined)[]) {
    for (const file of files ?? []) {
      if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
    }
  }
}
