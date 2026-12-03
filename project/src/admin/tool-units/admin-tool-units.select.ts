import { Prisma } from '../../generated/prisma/client.js';
import { userBriefSelect } from '../../common/selects/shared.select.js';

// A unit as seen by the admin (inside a tool, or on its own).
export const toolUnitSelect = {
  id: true,
  code: true,
  status: true,
  ownerCommissionRate: true,
  createdAt: true,
  owner: { select: userBriefSelect },
} satisfies Prisma.ToolUnitSelect;

// A unit on its own: also says which tool it belongs to.
export const toolUnitWithToolSelect = {
  ...toolUnitSelect,
  tool: { select: { id: true, name: true } },
} satisfies Prisma.ToolUnitSelect;
