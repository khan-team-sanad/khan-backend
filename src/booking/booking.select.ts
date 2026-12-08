import { Prisma } from '../generated/prisma/client.js';
import { primaryImageSelect } from '../common/selects/shared.select.js';

export const deliverySelect = {
  addressText: true,
  latitude: true,
  longitude: true,
  deliveryAmount: true,
  collectionAmount: true,
} satisfies Prisma.BookingDeliverySelect;

export const toolBriefSelect = {
  id: true,
  name: true,
  images: primaryImageSelect,
} satisfies Prisma.ToolSelect;

export const cartSelect = {
  id: true,
  expiresAt: true,
  deliveryMethod: true,
  returnMethod: true,
  delivery: { select: deliverySelect },
  bookingPackages: {
    select: {
      package: {
        select: { id: true, name: true, imageUrl: true, hourlyPrice: true, dailyPrice: true },
      },
    },
  },
  bookingItems: {
    select: {
      id: true,
      packageId: true,
      hourlyPriceAtBooking: true,
      dailyPriceAtBooking: true,
      depositAmountAtBooking: true,
      tool: { select: { ...toolBriefSelect, technicianFee: true } },
    },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.BookingSelect;

export const bookingListSelect = {
  id: true,
  code: true,
  status: true,
  rentalType: true,
  duration: true,
  rentalTotal: true,
  startTime: true,
  endTime: true,
  confirmedAt: true,
  createdAt: true,
  _count: { select: { bookingItems: true } },
} satisfies Prisma.BookingSelect;

export const bookingDetailSelect = {
  ...bookingListSelect,
  deliveryMethod: true,
  returnMethod: true,
  cancelReason: true,
  cancelledAt: true,
  delivery: { select: deliverySelect },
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
      priceAtBooking: true,
      depositAmountAtBooking: true,
      protectionFeeAtBooking: true,
      lateFee: true,
      damageLevel: true,
      actualReturnTime: true,
      tool: { select: toolBriefSelect },
    },
    orderBy: { id: 'asc' },
  },
  technicianAssignment: {
    select: {
      status: true,
      technicianFee: true,
      tools: { select: { tool: { select: { id: true, name: true } } } },
      technician: { select: { firstName: true, lastName: true, phone: true } },
    },
  },
} satisfies Prisma.BookingSelect;

export const adminBookingListSelect = {
  ...bookingListSelect,
  customerId: true,
  customer: { select: { id: true, firstName: true, lastName: true, phone: true } },
} satisfies Prisma.BookingSelect;

export const adminBookingDetailSelect = {
  ...bookingDetailSelect,
  customer: { select: { id: true, firstName: true, lastName: true, phone: true } },
  delivery: { select: { ...deliverySelect, driverName: true, driverPhone: true } },
  cancelledByUser: { select: { id: true, firstName: true, lastName: true, role: true } },
  technicianAssignment: {
    select: {
      id: true,
      status: true,
      technicianFee: true,
      commissionRateAtBooking: true,
      acceptedAt: true,
      completedAt: true,
      paidAt: true,
      technician: { select: { id: true, firstName: true, lastName: true, phone: true } },
    },
  },
  payments: {
    select: { id: true, type: true, amount: true, createdAt: true },
    orderBy: { id: 'asc' },
  },
  bookingItems: {
    select: {
      id: true,
      packageId: true,
      priceAtBooking: true,
      depositAmountAtBooking: true,
      protectionFeeAtBooking: true,
      lateFee: true,
      damageLevel: true,
      actualReturnTime: true,
      tool: { select: toolBriefSelect },
      toolUnit: {
        select: {
          id: true,
          code: true,
          status: true,
          owner: { select: { id: true, firstName: true, lastName: true, phone: true } },
        },
      },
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
} satisfies Prisma.BookingSelect;
