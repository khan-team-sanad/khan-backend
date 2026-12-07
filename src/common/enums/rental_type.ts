export const RentalType = {
  HOURLY: 'HOURLY',
  DAILY: 'DAILY',
} as const;

export type RentalType = (typeof RentalType)[keyof typeof RentalType];
