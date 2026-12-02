import { Prisma } from '../generated/prisma/client.js';
import { primaryImageSelect } from '../common/selects/shared.select.js';

const packageBaseSelect = {
  id: true,
  name: true,
  description: true,
  imageUrl: true,
  hourlyPrice: true,
  dailyPrice: true,
} satisfies Prisma.PackageSelect;

// Customer / visitor: GET /packages, GET /packages/:id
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

// Admin: GET /packages/admin and the result of create / update / tool changes.
// Tool isActive is kept so the admin can see an inactive tool inside the package.
export const packageAdminSelect = {
  ...packageBaseSelect,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  packageTools: {
    select: {
      quantity: true,
      tool: {
        select: {
          id: true,
          name: true,
          isActive: true,
          images: primaryImageSelect,
        },
      },
    },
  },
} satisfies Prisma.PackageSelect;
