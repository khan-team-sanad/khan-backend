import { Prisma } from '../generated/prisma/client.js';
import {
  categoryBriefSelect,
  primaryImageSelect,
  toolImageSelect,
} from '../common/selects/shared.select.js';
import { toolUnitSelect } from '../tool-unit/tool-unit.select.js';

const toolPricingSelect = {
  id: true,
  name: true,
  hourlyPrice: true,
  dailyPrice: true,
  depositAmount: true,
  technicianFee: true,
} satisfies Prisma.ToolSelect;

// ==================== Customer / visitor ====================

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

// ==================== Admin ====================

// GET /tools/admin
export const toolAdminListSelect = {
  ...toolListSelect,
  isActive: true,
  createdAt: true,
  _count: { select: { units: true } },
} satisfies Prisma.ToolSelect;

// GET /tools/admin/:id, and the result of create / update
export const toolAdminDetailSelect = {
  ...toolPricingSelect,
  description: true,
  safetyVideoUrl: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  category: { select: categoryBriefSelect },
  images: {
    select: toolImageSelect,
    orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
  },
  units: { select: toolUnitSelect, orderBy: { code: 'asc' } },
  packageTools: {
    select: {
      quantity: true,
      package: { select: { id: true, name: true, isActive: true } },
    },
  },
} satisfies Prisma.ToolSelect;
