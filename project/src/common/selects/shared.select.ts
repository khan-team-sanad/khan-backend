import { Prisma } from '../../generated/prisma/client.js';

// Public user info that is safe to send to the front (never include password).
export const userBriefSelect = {
  id: true,
  firstName: true,
  lastName: true,
  phone: true,
} satisfies Prisma.UserSelect;

export const categoryBriefSelect = {
  id: true,
  name: true,
} satisfies Prisma.CategorySelect;

export const toolImageSelect = {
  id: true,
  imageUrl: true,
  isPrimary: true,
} satisfies Prisma.ToolImageSelect;

// Only the primary image, for list cards.
export const primaryImageSelect = {
  where: { isPrimary: true },
  take: 1,
  select: { id: true, imageUrl: true },
} satisfies Prisma.Tool$imagesArgs;
