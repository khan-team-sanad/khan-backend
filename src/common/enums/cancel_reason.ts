export const CancelReason = {
  CUSTOMER_REQUEST: 'CUSTOMER_REQUEST',
  NO_SHOW: 'NO_SHOW',
  DELIVERY_NOT_POSSIBLE: 'DELIVERY_NOT_POSSIBLE',
  TOOL_UNAVAILABLE: 'TOOL_UNAVAILABLE',
} as const;

export type CancelReason = (typeof CancelReason)[keyof typeof CancelReason];
