import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  BookingStatus,
  DamageLevel,
  PaymentType,
  Prisma,
  RentalType,
  ReturnMethod,
  ToolUnitStatus,
} from '../../generated/prisma/client.js';
import { BookingConfigService } from '../../booking/booking-config.service.js';
import {
  isDepositKept,
  lateFeeFor,
  percentOf,
  roundToNearestTen,
  sumBy,
} from '../../booking/booking.pricing.js';
import { AdminBookingsService } from './admin-bookings.service.js';
import { HandoverBookingDto } from './dto/handover-booking.dto.js';
import { ReturnBookingItemDto } from './dto/return-booking-item.dto.js';

const HOUR = 3_600_000;

export const INSPECTIONS_FOLDER = 'inspections';

@Injectable()
export class AdminBookingHandoverService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: BookingConfigService,
    private readonly bookings: AdminBookingsService,
  ) { }

  // POST /admin/bookings/:id/handover
  // One photo per line. Starts the rental, records the counter payments and the owners' earnings.
  async handover(
    adminId: number,
    bookingId: number,
    dto: HandoverBookingDto,
    images: Express.Multer.File[],
  ) {
    try {
      this.config.assertBusinessHours();

      const booking = await this.prisma.booking.findUnique({
        where: { id: bookingId },
        select: {
          status: true,
          rentalType: true,
          duration: true,
          rentalTotal: true,
          delivery: { select: { deliveryAmount: true, collectionAmount: true } },
          bookingItems: {
            select: {
              id: true,
              priceAtBooking: true,
              depositAmountAtBooking: true,
              protectionFeeAtBooking: true,
              toolUnit: { select: { ownerId: true, ownerCommissionRate: true } },
            },
          },
        },
      });

      if (!booking) {
        throw new NotFoundException('الحجز غير موجود');
      }
      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new BadRequestException('يمكن تسليم الحجوزات المؤكدة فقط');
      }

      this.assertOnePhotoPerLine(booking.bookingItems.map((i) => i.id), dto, images);

      const now = new Date();
      const hoursPerUnit = booking.rentalType === RentalType.HOURLY ? 1 : 24;
      const endTime = new Date(now.getTime() + booking.duration * hoursPerUnit * HOUR);

      const payments: { type: PaymentType; amount: number }[] = [
        { type: PaymentType.RENT, amount: booking.rentalTotal },
        {
          type: PaymentType.DEPOSIT,
          amount: sumBy(booking.bookingItems, (i) => roundToNearestTen(i.depositAmountAtBooking)),
        },
        {
          type: PaymentType.PROTECTION_FEE,
          amount: sumBy(booking.bookingItems, (i) => i.protectionFeeAtBooking),
        },
        { type: PaymentType.DELIVERY_FEE, amount: booking.delivery?.deliveryAmount ?? 0 },
        { type: PaymentType.COLLECTION_FEE, amount: booking.delivery?.collectionAmount ?? 0 },
      ];

      const ownerLines = booking.bookingItems.filter((i) => i.toolUnit?.ownerId);

      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.booking.updateMany({
          where: { id: bookingId, status: BookingStatus.CONFIRMED },
          data: { status: BookingStatus.ACTIVE, startTime: now, endTime },
        });

        if (count === 0) {
          throw new BadRequestException('تم تسليم هذا الحجز أو إلغاؤه للتو');
        }

        await tx.inspection.createMany({
          data: dto.items.map((item, index) => ({
            bookingItemId: item.bookingItemId,
            handoverImageUrl: this.fileUrl(images[index]),
            handoverNotes: item.notes,
            handoverAdminId: adminId,
            handoverAt: now,
          })),
        });

        await tx.payment.createMany({
          data: payments
            .filter((p) => p.amount > 0)
            .map((p) => ({ ...p, bookingId, createdByAdminId: adminId })),
        });

        // Owner share = line rent × the unit's commission rate (owner units are never in packages).
        await tx.ownerEarning.createMany({
          data: ownerLines.map((line) => {
            const rate = Number(line.toolUnit!.ownerCommissionRate ?? 0);
            return {
              ownerId: line.toolUnit!.ownerId!,
              bookingItemId: line.id,
              amount: percentOf(line.priceAtBooking, rate),
              commissionRateAtBooking: rate,
            };
          }),
        });
      });
    } catch (error) {
      this.deleteFiles(images);
      throw error;
    }

    return this.bookings.findOne(bookingId);
  }

  // POST /admin/bookings/:id/items/:itemId/return
  // Returns one unit: late fee, deposit refund or keep, unit status. The booking becomes RETURNED
  // when its last unit comes back.
  async returnItem(
    adminId: number,
    bookingId: number,
    itemId: number,
    dto: ReturnBookingItemDto,
    image: Express.Multer.File,
  ) {
    let result: { lateHours: number; lateFee: number; depositRefunded: number; depositKept: number };

    try {
      this.config.assertBusinessHours();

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

      if (!item) {
        throw new NotFoundException('العنصر غير موجود في هذا الحجز');
      }
      if (item.booking.status !== BookingStatus.ACTIVE || !item.inspection) {
        throw new BadRequestException('يمكن إرجاع عناصر الحجوزات المسلَّمة فقط');
      }
      if (item.actualReturnTime) {
        throw new BadRequestException('تم إرجاع هذا العنصر مسبقاً');
      }

      const returnTime = this.resolveReturnTime(dto, item.booking);
      const { lateHours, lateFee } = lateFeeFor(item.booking.endTime!, returnTime, item.dailyPriceAtBooking);
      const deposit = roundToNearestTen(item.depositAmountAtBooking);
      const kept = isDepositKept(dto.damageLevel, item.protectionFeeAtBooking);
      result = {
        lateHours,
        lateFee,
        depositRefunded: kept ? 0 : deposit,
        depositKept: kept ? deposit : 0,
      };

      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.bookingItem.updateMany({
          where: { id: itemId, actualReturnTime: null },
          data: { damageLevel: dto.damageLevel, actualReturnTime: returnTime, lateFee },
        });

        if (count === 0) {
          throw new BadRequestException('تم إرجاع هذا العنصر مسبقاً');
        }

        await tx.inspection.update({
          where: { bookingItemId: itemId },
          data: {
            returnImageUrl: this.fileUrl(image),
            returnNotes: dto.notes,
            returnAdminId: adminId,
            returnAt: new Date(),
          },
        });

        // A majorly damaged unit goes to maintenance; the admin can release it later.
        await tx.toolUnit.updateMany({
          where: { id: item.toolUnitId!, status: ToolUnitStatus.RENTED },
          data: {
            status:
              dto.damageLevel === DamageLevel.MAJOR ? ToolUnitStatus.MAINTENANCE : ToolUnitStatus.AVAILABLE,
          },
        });

        const payments: Prisma.PaymentCreateManyInput[] = [
          { type: PaymentType.LATE_FEE, amount: lateFee, bookingId, createdByAdminId: adminId },
          {
            type: PaymentType.DEPOSIT_REFUND,
            amount: result.depositRefunded,
            bookingId,
            createdByAdminId: adminId,
          },
        ];
        await tx.payment.createMany({ data: payments.filter((p) => p.amount > 0) });

        const stillOut = await tx.bookingItem.count({
          where: { bookingId, actualReturnTime: null },
        });
        if (stillOut === 0) {
          await tx.booking.updateMany({
            where: { id: bookingId, status: BookingStatus.ACTIVE },
            data: { status: BookingStatus.RETURNED },
          });
        }
      });
    } catch (error) {
      this.deleteFiles([image]);
      throw error;
    }

    return { ...result, booking: await this.bookings.findOne(bookingId) };
  }

  // ==================== Helpers ====================

  private assertOnePhotoPerLine(
    lineIds: number[],
    dto: HandoverBookingDto,
    images: Express.Multer.File[],
  ) {
    const sentIds = dto.items.map((i) => i.bookingItemId);
    const allLinesOnce =
      new Set(sentIds).size === sentIds.length &&
      sentIds.length === lineIds.length &&
      lineIds.every((id) => sentIds.includes(id));

    if (!allLinesOnce) {
      throw new BadRequestException('يجب إرسال كل عناصر الحجز مرة واحدة فقط في items');
    }
    if (images.length !== sentIds.length) {
      throw new BadRequestException('يجب إرفاق صورة واحدة لكل عنصر وبنفس ترتيب items');
    }
  }

  // Self returns happen now. For COLLECTION the admin may enter the driver's pickup time.
  private resolveReturnTime(
    dto: ReturnBookingItemDto,
    booking: { startTime: Date | null; returnMethod: ReturnMethod },
  ) {
    if (!dto.actualReturnTime) return new Date();

    if (booking.returnMethod !== ReturnMethod.COLLECTION) {
      throw new BadRequestException('يُحدَّد وقت الإرجاع يدوياً فقط عند الاستلام من العنوان');
    }
    if (dto.actualReturnTime > new Date() || dto.actualReturnTime < booking.startTime!) {
      throw new BadRequestException('وقت الإرجاع يجب أن يكون بين وقت التسليم والآن');
    }

    return dto.actualReturnTime;
  }

  private fileUrl(file: Express.Multer.File) {
    return `uploads/${INSPECTIONS_FOLDER}/${file.filename}`;
  }

  private deleteFiles(files: (Express.Multer.File | undefined)[]) {
    for (const file of files) {
      if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
    }
  }
}
