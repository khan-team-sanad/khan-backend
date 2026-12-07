export const EarningStatus = {
  PENDING: 'PENDING',
  PAID: 'PAID',
} as const;

export type EarningStatus = (typeof EarningStatus)[keyof typeof EarningStatus];
