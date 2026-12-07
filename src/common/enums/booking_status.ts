export const BookingStatus = {
  CONFIRMED: 'CONFIRMED',
  ACTIVE: 'ACTIVE',
  RETURNED: 'RETURNED',
  CANCELLED: 'CANCELLED',
  INCART: 'INCART',
} as const;

export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];
