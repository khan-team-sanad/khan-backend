export const DeliveryMethod = {
  PICKUP: 'PICKUP',
  DELIVERY: 'DELIVERY',
} as const;

export type DeliveryMethod = (typeof DeliveryMethod)[keyof typeof DeliveryMethod];
