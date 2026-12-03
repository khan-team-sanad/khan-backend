import { Prisma } from '../../generated/prisma/client.js';
import { userBriefSelect } from '../../common/selects/shared.select.js';
import { bookingListSelect } from '../../booking/booking.select.js';

// GET /admin/bookings
export const adminBookingListSelect = {
  ...bookingListSelect,
  deliveryMethod: true,
  returnMethod: true,
  customer: { select: userBriefSelect },
} satisfies Prisma.BookingSelect;

// GET /admin/bookings/:id
export const adminBookingDetailSelect = {
  ...adminBookingListSelect,
  cancelReason: true,
  cancelledAt: true,
  cancelledByUser: { select: userBriefSelect },
  delivery: {
    select: {
      addressText: true,
      latitude: true,
      longitude: true,
      deliveryAmount: true,
      collectionAmount: true,
      driverName: true,
      driverPhone: true,
    },
  },
  bookingPackages: {
    select: {
      packagePriceAtBooking: true,
      package: { select: { id: true, name: true, imageUrl: true } },
    },
  },
  bookingItems: {
    select: {
      id: true,
      packageId: true,
      hourlyPriceAtBooking: true,
      dailyPriceAtBooking: true,
      priceAtBooking: true,
      depositAmountAtBooking: true,
      protectionFeeAtBooking: true,
      lateFee: true,
      damageLevel: true,
      actualReturnTime: true,
      tool: { select: { id: true, name: true } },
      toolUnit: { select: { id: true, code: true, owner: { select: userBriefSelect } } },
      inspection: {
        select: {
          handoverImageUrl: true,
          handoverNotes: true,
          handoverAt: true,
          returnImageUrl: true,
          returnNotes: true,
          returnAt: true,
        },
      },
    },
    orderBy: { id: 'asc' },
  },
  payments: {
    select: { id: true, type: true, amount: true, createdAt: true },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.BookingSelect;
