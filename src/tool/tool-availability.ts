import { BookingStatus, Prisma, ToolUnitStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const AvailabilityStatus = {
  AVAILABLE: 'AVAILABLE',
  IN_CART: 'IN_CART',
  UNAVAILABLE: 'UNAVAILABLE',
} as const;

export type AvailabilityStatus = (typeof AvailabilityStatus)[keyof typeof AvailabilityStatus];

export interface ToolAvailability {
  availableCount: number;
  inCartCount: number;
  availabilityStatus: AvailabilityStatus;
}

// Units stay AVAILABLE in the DB while in a cart; a unit counts as "in cart" only while
// it sits in an INCART booking whose hold has not expired yet.
export async function getToolsAvailability(prisma: PrismaService, toolIds: number[]) {
  const result = new Map<number, ToolAvailability>();
  if (toolIds.length === 0) return result;

  const activeHold: Prisma.BookingItemWhereInput = {
    booking: { status: BookingStatus.INCART, expiresAt: { gt: new Date() } },
  };

  const countPerTool = (bookingItems: Prisma.BookingItemListRelationFilter) =>
    prisma.toolUnit.groupBy({
      by: ['toolId'],
      where: { toolId: { in: toolIds }, status: ToolUnitStatus.AVAILABLE, bookingItems },
      _count: { _all: true },
    });

  const [freeRows, heldRows] = await Promise.all([
    countPerTool({ none: activeHold }),
    countPerTool({ some: activeHold }),
  ]);

  const free = new Map(freeRows.map((r) => [r.toolId, r._count._all]));
  const held = new Map(heldRows.map((r) => [r.toolId, r._count._all]));

  for (const id of toolIds) {
    const availableCount = free.get(id) ?? 0;
    const inCartCount = held.get(id) ?? 0;

    result.set(id, {
      availableCount,
      inCartCount,
      availabilityStatus:
        availableCount > 0
          ? AvailabilityStatus.AVAILABLE
          : inCartCount > 0
            ? AvailabilityStatus.IN_CART
            : AvailabilityStatus.UNAVAILABLE,
    });
  }

  return result;
}
