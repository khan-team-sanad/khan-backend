export const TechnicianAssignmentStatus = {
  OPEN: 'OPEN',
  ACCEPTED: 'ACCEPTED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;

export type TechnicianAssignmentStatus =
  (typeof TechnicianAssignmentStatus)[keyof typeof TechnicianAssignmentStatus];
