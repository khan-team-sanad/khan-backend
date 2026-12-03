import { Prisma } from '../../generated/prisma/client.js';
import { primaryImageSelect } from '../../common/selects/shared.select.js';
import { packageBaseSelect } from '../../package/package.select.js';

// Admin: list, detail, and the result of create / update / tool changes.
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
