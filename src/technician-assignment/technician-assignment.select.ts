import { Prisma } from '../generated/prisma/client.js';

const personSelect = { id: true, firstName: true, lastName: true, phone: true } as const;
const chosenToolsSelect = {
  tools: { select: { tool: { select: { id: true, name: true } } } },
} as const;

export const customerAssignmentSelect = {
  id: true, status: true, technicianFee: true, createdAt: true,
} satisfies Prisma.TechnicianAssignmentSelect;

// Open list: no customer phone yet. Include status so the FE contract stays uniform with /my.
export const openRequestSelect = {
  id: true,
  status: true,
  technicianFee: true,
  commissionRateAtBooking: true,
  createdAt: true,
  ...chosenToolsSelect,
  booking: {
    select: {
      id: true,
      code: true,
      status: true,
      rentalType: true,
      duration: true,
      confirmedAt: true,
      deliveryMethod: true,
    },
  },
} satisfies Prisma.TechnicianAssignmentSelect;

// After accepting: the technician needs the customer and the place
export const jobSelect = {
  id: true,
  status: true,
  technicianFee: true,
  commissionRateAtBooking: true,
  acceptedAt: true,
  completedAt: true,
  paidAt: true,
  createdAt: true,
  ...chosenToolsSelect,
  booking: {
    select: {
      id: true, code: true, status: true, rentalType: true, duration: true,
      startTime: true, endTime: true, deliveryMethod: true,
      customer: { select: personSelect },
      delivery: { select: { addressText: true, latitude: true, longitude: true } },
    },
  },
} satisfies Prisma.TechnicianAssignmentSelect;

export const adminAssignmentSelect = {
  ...jobSelect,
  technician: { select: personSelect },
} satisfies Prisma.TechnicianAssignmentSelect;
