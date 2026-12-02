import { Prisma } from '../generated/prisma/client.js';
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

  const rows = await prisma.$queryRaw<{ toolId: number; availableCount: number; inCartCount: number }[]>`
    SELECT u."toolId" AS "toolId",
      COUNT(*) FILTER (WHERE h.held IS NULL)::int AS "availableCount",
      COUNT(*) FILTER (WHERE h.held IS NOT NULL)::int AS "inCartCount"
    FROM "ToolUnit" u
    LEFT JOIN LATERAL (
      SELECT 1 AS held FROM "BookingItem" bi
      JOIN "Booking" b ON b.id = bi."bookingId"
      WHERE bi."toolUnitId" = u.id
        AND b.status = 'INCART'
        AND b."expiresAt" > NOW()
      LIMIT 1
    ) h ON TRUE
    WHERE u.status = 'AVAILABLE'
      AND u."toolId" IN (${Prisma.join(toolIds)})
    GROUP BY u."toolId"`;

  const counts = new Map(rows.map((r) => [r.toolId, r]));

  for (const id of toolIds) {
    const availableCount = counts.get(id)?.availableCount ?? 0;
    const inCartCount = counts.get(id)?.inCartCount ?? 0;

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
