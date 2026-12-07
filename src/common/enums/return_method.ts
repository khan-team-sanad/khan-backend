export const ReturnMethod = {
  SELF: 'SELF',
  COLLECTION: 'COLLECTION',
} as const;

export type ReturnMethod = (typeof ReturnMethod)[keyof typeof ReturnMethod];
