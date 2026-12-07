export const ToolUnitStatus = {
  AVAILABLE: 'AVAILABLE',
  RENTED: 'RENTED',
  MAINTENANCE: 'MAINTENANCE',
  LOST: 'LOST',
} as const;

export type ToolUnitStatus = (typeof ToolUnitStatus)[keyof typeof ToolUnitStatus];
