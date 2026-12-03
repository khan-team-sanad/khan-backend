import { Prisma } from '../../generated/prisma/client.js';
import {
  categoryBriefSelect,
  toolImageSelect,
} from '../../common/selects/shared.select.js';
import { toolListSelect, toolPricingSelect } from '../../tool/tool.select.js';
import { toolUnitSelect } from '../tool-units/admin-tool-units.select.js';

// GET /admin/tools
export const toolAdminListSelect = {
  ...toolListSelect,
  isActive: true,
  createdAt: true,
  _count: { select: { units: true } },
} satisfies Prisma.ToolSelect;

// GET /admin/tools/:id, and the result of create / update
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
