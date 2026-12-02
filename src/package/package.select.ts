import { Prisma } from '../generated/prisma/client.js';
import { primaryImageSelect } from '../common/selects/shared.select.js';

// Public shapes. Admin shapes live in src/admin/packages/admin-packages.select.ts

export const packageBaseSelect = {
  id: true,
  name: true,
  description: true,
  imageUrl: true,
  hourlyPrice: true,
  dailyPrice: true,
} satisfies Prisma.PackageSelect;

// GET /packages, GET /packages/:id
export const packagePublicSelect = {
  ...packageBaseSelect,
  packageTools: {
    select: {
      quantity: true,
      tool: {
        select: { id: true, name: true, images: primaryImageSelect },
      },
    },
  },
} satisfies Prisma.PackageSelect;
