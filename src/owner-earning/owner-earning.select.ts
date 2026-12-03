import { Prisma } from '../generated/prisma/client.js';

export const ownerEarningSelect = {
  id: true,
  amount: true,
  commissionRateAtBooking: true,
  status: true,
  paidAt: true,
  createdAt: true,
  bookingItem: {
    select: {
      priceAtBooking: true,
      booking: { select: { id: true, code: true } },
      tool: { select: { id: true, name: true } },
      toolUnit: { select: { code: true } },
    },
  },
} satisfies Prisma.OwnerEarningSelect;

export const adminOwnerEarningSelect = {
  ...ownerEarningSelect,
  owner: { select: { id: true, firstName: true, lastName: true, phone: true } },
} satisfies Prisma.OwnerEarningSelect;