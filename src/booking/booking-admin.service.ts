import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  BookingStatus,
  CancelReason,
  PaymentType,
  Prisma,
  ReturnMethod,
  TechnicianAssignmentStatus,
  ToolUnitStatus,
} from '../generated/prisma/client.js';
import { BookingConfigService } from './booking-config.service.js';
import { PaymentService } from '../payment/payment.service.js';
import { OwnerEarningService } from '../owner-earning/owner-earning.service.js';
import { isDepositKept, lateFeeFor, rentalEndTime, sumBy } from './booking.pricing.js';
import { adminBookingDetailSelect, adminBookingListSelect } from './booking.select.js';

import { SetDriverDto } from './dto/request/admin/set-driver.dto.js';
import { FilterBookingsAdminDto } from './dto/request/admin/filter-bookings-admin.dto.js';
import { HandoverBookingDto } from './dto/request/admin/handover-booking.dto.js';
import { ReturnBookingDto } from './dto/request/admin/return-booking.dto.js';
import { AdminCancelBookingDto } from './dto/request/admin/admin-cancel-booking.dto.js';

// What handover and return need to know about a booking.
const flowSelect = {
  id: true,
  status: true,
  rentalType: true,
  duration: true,
  rentalTotal: true,
  startTime: true,
  endTime: true,
  returnMethod: true,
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
      dailyPriceAtBooking: true,
    },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.BookingSelect;

type FlowBooking = Prisma.BookingGetPayload<{ select: typeof flowSelect }>;

@Injectable()
export class BookingAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: BookingConfigService,
    private readonly payment: PaymentService,
    private readonly ownerEarning: OwnerEarningService,
  ) {}

  // ───────────────────────── Queries ─────────────────────────

  async getAllBookings(q: FilterBookingsAdminDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 10;

    const where: Prisma.BookingWhereInput = {
      status: { not: BookingStatus.INCART, ...(q.status && { equals: q.status }) },
      ...(q.search && {
        OR: [
          { code: { contains: q.search, mode: 'insensitive' } },
          { customer: { phone: { contains: q.search } } },
          { customer: { firstName: { contains: q.search, mode: 'insensitive' } } },
          { customer: { lastName: { contains: q.search, mode: 'insensitive' } } },
        ],
      }),
    };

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

    // No-show history is calculated from the bookings (C40), one query for the whole page.
    const counts = await this.prisma.booking.groupBy({
      by: ['customerId'],
      where: {
        customerId: { in: rows.map((r) => r.customerId) },
        cancelReason: CancelReason.NO_SHOW,
      },
      _count: { _all: true },
    });
    const noShows = new Map(counts.map((c) => [c.customerId, c._count._all]));

    return {
      items: rows.map((r) => ({ ...r, noShowCount: noShows.get(r.customerId) ?? 0 })),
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
    return booking;
  }

  // ───────────────────────── Handover ─────────────────────────

  async handoverBooking(
    adminId: number,
    bookingId: number,
    dto: HandoverBookingDto,
    files: Express.Multer.File[],
  ) {
    try {
      this.config.assertBusinessHours();

      const booking = await this.findFlowBooking(bookingId, BookingStatus.CONFIRMED);
      this.assertCoversAllItems(booking, dto.items.map((i) => i.bookingItemId));
      this.assertOnePhotoPerItem(files, dto.items.length);

      const now = new Date();
      const endTime = rentalEndTime(now, booking.rentalType, booking.duration);
      const swaps = new Map(dto.items.map((i) => [i.bookingItemId, i]));

      await this.prisma.$transaction(async (tx) => {
        // 1. Only a CONFIRMED booking can be handed over (blocks a double handover).
        const { count } = await tx.booking.updateMany({
          where: { id: bookingId, status: BookingStatus.CONFIRMED },
          data: { status: BookingStatus.ACTIVE, startTime: now, endTime },
        });
        if (count === 0) throw new ConflictException('تم تسليم هذا الحجز أو تغيّرت حالته');

        // 2. Per line: optional swap (C101), then save the handover inspection (C69).
        const usedUnits = new Set<number>();
        for (const [index, item] of booking.bookingItems.entries()) {
          const input = swaps.get(item.id)!;
          let unitId = item.toolUnitId!;

          if (input.toolUnitId && input.toolUnitId !== unitId) {
            await this.swapUnit(tx, item, input.toolUnitId);
            unitId = input.toolUnitId;
            await tx.bookingItem.update({ where: { id: item.id }, data: { toolUnitId: unitId } });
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

        // 3. Read the final lines AFTER the swaps, so the earning goes to the copy really handed over.
        const finalItems = await tx.bookingItem.findMany({
          where: { bookingId },
          select: {
            id: true,
            priceAtBooking: true,
            toolUnit: { select: { ownerId: true, ownerCommissionRate: true } },
          },
        });
        await this.ownerEarning.createForItems(tx, finalItems);

        // 4. The cash collected from the customer at handover (C3, C84).
        const technician = booking.technicianAssignment;
        await this.payment.record(tx, bookingId, adminId, [
          { type: PaymentType.RENT, amount: booking.rentalTotal },
          { type: PaymentType.DEPOSIT, amount: sumBy(booking.bookingItems, (i) => i.depositAmountAtBooking) },
          { type: PaymentType.PROTECTION_FEE, amount: sumBy(booking.bookingItems, (i) => i.protectionFeeAtBooking) },
          { type: PaymentType.DELIVERY_FEE, amount: booking.delivery?.deliveryAmount ?? 0 },
          { type: PaymentType.COLLECTION_FEE, amount: booking.delivery?.collectionAmount ?? 0 },
          {
            type: PaymentType.TECHNICIAN_FEE,
            amount:
              technician && technician.status !== TechnicianAssignmentStatus.CANCELLED
                ? technician.technicianFee
                : 0,
          },
        ]);
      });

      return this.getBookingById(bookingId);
    } catch (error) {
      this.deleteFiles(files);
      throw error;
    }
  }

  // ───────────────────────── Return ─────────────────────────

  async returnBooking(
    adminId: number,
    bookingId: number,
    dto: ReturnBookingDto,
    files: Express.Multer.File[],
  ) {
    try {
      const booking = await this.findFlowBooking(bookingId, BookingStatus.ACTIVE);
      this.assertCoversAllItems(booking, dto.items.map((i) => i.bookingItemId));
      this.assertOnePhotoPerItem(files, dto.items.length);

      const now = new Date();
      const inputs = new Map(dto.items.map((i) => [i.bookingItemId, i]));
      const endTime = booking.endTime!;
      const startTime = booking.startTime!;

      let lateTotal = 0;
      let refundTotal = 0;

      const lines = booking.bookingItems.map((item, index) => {
        const input = inputs.get(item.id)!;

        // A manual return time is allowed only when the driver collected the tool (C53).
        if (input.actualReturnTime && booking.returnMethod !== ReturnMethod.COLLECTION) {
          throw new BadRequestException('وقت الإرجاع اليدوي متاح فقط عند الاستلام عبر السائق');
        }
        const returnTime = input.actualReturnTime ? new Date(input.actualReturnTime) : now;
        if (returnTime > now || returnTime < startTime) {
          throw new BadRequestException('وقت الإرجاع غير صالح');
        }

        const { lateFee } = lateFeeFor(endTime, returnTime, item.dailyPriceAtBooking);
        const kept = isDepositKept(input.damageLevel, item.protectionFeeAtBooking);

        lateTotal += lateFee;
        refundTotal += kept ? 0 : item.depositAmountAtBooking;

        return { item, input, returnTime, file: files[index] };
      });

      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.booking.updateMany({
          where: { id: bookingId, status: BookingStatus.ACTIVE },
          data: { status: BookingStatus.RETURNED },
        });
        if (count === 0) throw new ConflictException('تم إرجاع هذا الحجز أو تغيّرت حالته');

        for (const { item, input, returnTime, file } of lines) {
          await tx.bookingItem.update({
            where: { id: item.id },
            data: { damageLevel: input.damageLevel, actualReturnTime: returnTime },
          });

          await tx.inspection.update({
            where: { bookingItemId: item.id },
            data: {
              returnImageUrl: this.fileUrl(file),
              returnNotes: input.notes ?? null,
              returnAdminId: adminId,
              returnAt: now,
            },
          });

          // C98: the copy goes back to AVAILABLE. The admin sets MAINTENANCE himself if needed (C83).
          await tx.toolUnit.updateMany({
            where: { id: item.toolUnitId!, status: ToolUnitStatus.RENTED },
            data: { status: ToolUnitStatus.AVAILABLE },
          });
        }

        await this.payment.record(tx, bookingId, adminId, [
          { type: PaymentType.LATE_FEE, amount: lateTotal },
          { type: PaymentType.DEPOSIT_REFUND, amount: refundTotal },
        ]);
      });

      return this.getBookingById(bookingId);
    } catch (error) {
      this.deleteFiles(files);
      throw error;
    }
  }

  // ───────────────────────── Cancel / no-show / driver ─────────────────────────

  markNoShow(adminId: number, bookingId: number) {
    return this.cancelByAdmin(adminId, bookingId, CancelReason.NO_SHOW);
  }

  adminCancelBooking(adminId: number, bookingId: number, dto: AdminCancelBookingDto) {
    return this.cancelByAdmin(adminId, bookingId, dto.cancelReason);
  }

  async setDriver(bookingId: number, dto: SetDriverDto) {
    const { count } = await this.prisma.bookingDelivery.updateMany({
      where: { bookingId },
      data: { driverName: dto.driverName, driverPhone: dto.driverPhone },
    });
    if (count === 0) {
      throw new BadRequestException('هذا الحجز لا يتضمن توصيلاً أو استلاماً عبر السائق');
    }
    return this.getBookingById(bookingId);
  }

  // ───────────────────────── Private helpers ─────────────────────────

  // Shared by no-show and admin cancel: only a CONFIRMED booking (before handover) can be cancelled.
  private async cancelByAdmin(adminId: number, bookingId: number, reason: CancelReason) {
    const booking = await this.findFlowBooking(bookingId, BookingStatus.CONFIRMED);
    const unitIds = booking.bookingItems.map((i) => i.toolUnitId).filter((id): id is number => !!id);

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.booking.updateMany({
        where: { id: bookingId, status: BookingStatus.CONFIRMED },
        data: {
          status: BookingStatus.CANCELLED,
          cancelReason: reason,
          cancelledAt: new Date(),
          cancelledByUserId: adminId,
        },
      });
      if (count === 0) throw new ConflictException('تغيّرت حالة الحجز');

      await tx.toolUnit.updateMany({
        where: { id: { in: unitIds }, status: ToolUnitStatus.RENTED },
        data: { status: ToolUnitStatus.AVAILABLE },
      });

      // A cancel closes the technician request in the same step (C42).
      await tx.technicianAssignment.updateMany({
        where: {
          bookingId,
          status: { in: [TechnicianAssignmentStatus.OPEN, TechnicianAssignmentStatus.ACCEPTED] },
        },
        data: { status: TechnicianAssignmentStatus.CANCELLED },
      });
    });

    return this.getBookingById(bookingId);
  }

  // Replaces the copy on a line: the new one must be free, the same tool, and (for package lines) a company copy.
  private async swapUnit(
    tx: Prisma.TransactionClient,
    item: FlowBooking['bookingItems'][number],
    newUnitId: number,
  ) {
    const unit = await tx.toolUnit.findUnique({
      where: { id: newUnitId },
      select: { toolId: true, ownerId: true },
    });
    if (!unit || unit.toolId !== item.toolId) {
      throw new BadRequestException('النسخة المختارة لا تتبع الأداة نفسها');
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
  }

  private async findFlowBooking(bookingId: number, expected: BookingStatus) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: flowSelect,
    });
    if (!booking) throw new NotFoundException('الحجز غير موجود');
    if (booking.status !== expected) {
      throw new BadRequestException('حالة الحجز لا تسمح بهذه العملية');
    }
    return booking;
  }

  // The request must list every line of the booking, once.
  private assertCoversAllItems(booking: FlowBooking, ids: number[]) {
    const expected = new Set(booking.bookingItems.map((i) => i.id));
    if (ids.length !== expected.size || new Set(ids).size !== ids.length || !ids.every((id) => expected.has(id))) {
      throw new BadRequestException('يجب تحديد جميع أسطر الحجز مرة واحدة فقط');
    }
  }

  // One photo per line, in the same order as dto.items (C69).
  private assertOnePhotoPerItem(files: Express.Multer.File[] | undefined, count: number) {
    if (!files || files.length !== count) {
      throw new BadRequestException('صورة واحدة مطلوبة لكل سطر، بنفس ترتيب الأسطر');
    }
  }

  private fileUrl(file: Express.Multer.File) {
    return `uploads/inspections/${file.filename}`;
  }

  private deleteFiles(files?: Express.Multer.File[]) {
    for (const file of files ?? []) {
      const fullPath = path.join(process.cwd(), this.fileUrl(file));
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    }
  }
}