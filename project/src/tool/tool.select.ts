import { Prisma } from '../generated/prisma/client.js';
import {
  categoryBriefSelect,
  primaryImageSelect,
  toolImageSelect,
} from '../common/selects/shared.select.js';

// Public shapes. Admin shapes live in src/admin/tools/admin-tools.select.ts

export const toolPricingSelect = {
  id: true,
  name: true,
  hourlyPrice: true,
  dailyPrice: true,
  depositAmount: true,
  technicianFee: true,
} satisfies Prisma.ToolSelect;

// GET /tools (catalog card)
export const toolListSelect = {
  ...toolPricingSelect,
  category: { select: categoryBriefSelect },
  images: primaryImageSelect,
} satisfies Prisma.ToolSelect;

// GET /tools/:id
export const toolDetailSelect = {
  ...toolPricingSelect,
  description: true,
  safetyVideoUrl: true,
  category: { select: categoryBriefSelect },
  images: {
    select: toolImageSelect,
    orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
  },
  packageTools: {
    where: { package: { isActive: true } },
    select: {
      quantity: true,
      package: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.ToolSelect;
