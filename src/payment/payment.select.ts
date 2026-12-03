import { Prisma } from '../generated/prisma/client.js';

const personSelect = { id: true, firstName: true, lastName: true, phone: true } as const;

export const paymentSelect = {
  id: true,
  type: true,
  amount: true,
  createdAt: true,
  booking: { select: { id: true, code: true } },
  recipientUser: { select: personSelect },
  createdByAdmin: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.PaymentSelect;