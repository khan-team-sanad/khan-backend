import { Prisma } from '../generated/prisma/client.js';
import { primaryImageSelect, userBriefSelect } from '../common/selects/shared.select.js';

const deliverySelect = {
  addressText: true,
  latitude: true,
  longitude: true,
  deliveryAmount: true,
  collectionAmount: true,
} satisfies Prisma.BookingDeliverySelect;

const toolBriefSelect = {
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
      technician: { select: userBriefSelect },
    },
  },
} satisfies Prisma.BookingSelect;

const requestToolsSelect = {
  bookingItems: { select: { tool: { select: { id: true, name: true } } } },
} satisfies Prisma.BookingSelect;

// What a technician sees before accepting: no customer contact details.
export const openTechnicianRequestSelect = {
  id: true,
  bookingId: true,
  technicianFee: true,
  createdAt: true,
  booking: {
    select: {
      rentalType: true,
      duration: true,
      deliveryMethod: true,
      ...requestToolsSelect,
    },
  },
} satisfies Prisma.TechnicianAssignmentSelect;

export const myTechnicianAssignmentSelect = {
  id: true,
  bookingId: true,
  status: true,
  technicianFee: true,
  acceptedAt: true,
  completedAt: true,
  booking: {
    select: {
      status: true,
      rentalType: true,
      duration: true,
      startTime: true,
      endTime: true,
      deliveryMethod: true,
      delivery: { select: { addressText: true, latitude: true, longitude: true } },
      customer: { select: userBriefSelect },
      ...requestToolsSelect,
    },
  },
} satisfies Prisma.TechnicianAssignmentSelect;
