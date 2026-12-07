export const DamageLevel = {
  NONE: 'NONE',
  MINOR: 'MINOR',
  MAJOR: 'MAJOR',
} as const;

export type DamageLevel = (typeof DamageLevel)[keyof typeof DamageLevel];
