import { Prisma } from '../generated/prisma/client.js';
import { BookingStatus } from '../common/enums/booking_status.js';
import { ToolUnitStatus } from '../common/enums/toolUnit_status.js';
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
  // Set only when the tool is fully rented and at least one ACTIVE copy has an end time still in the future.
  // Null for available tools, cart holds, confirmed-but-not-handed-over rentals, and overdue returns.
  expectedAvailableAt: Date | null;
  expectedAvailableMessage: string | null;
}

// Units stay AVAILABLE in the DB while in a cart; a unit counts as "in cart" only while
// it sits in an INCART booking whose hold has not expired yet.
export async function getToolsAvailability(prisma: PrismaService, toolIds: number[]) {
  const result = new Map<number, ToolAvailability>();
  if (toolIds.length === 0) return result;

  const now = new Date();
  const activeHold: Prisma.BookingItemWhereInput = {
    booking: { status: BookingStatus.INCART, expiresAt: { gt: now } },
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

  const unavailableIds = toolIds.filter((id) => (free.get(id) ?? 0) === 0 && (held.get(id) ?? 0) === 0);
  const expectedAt = await nextExpectedReturn(prisma, unavailableIds, now);

  for (const id of toolIds) {
    // C108: the catalog count is every AVAILABLE copy. A copy sitting in a cart is still AVAILABLE, so it stays in this number.
    const inCartCount = held.get(id) ?? 0;
    const availableCount = (free.get(id) ?? 0) + inCartCount;
    const freeCount = availableCount - inCartCount;
    const availabilityStatus =
      freeCount > 0
        ? AvailabilityStatus.AVAILABLE
        : inCartCount > 0
          ? AvailabilityStatus.IN_CART
          : AvailabilityStatus.UNAVAILABLE;
    const at = availabilityStatus === AvailabilityStatus.UNAVAILABLE ? (expectedAt.get(id) ?? null) : null;

    result.set(id, {
      availableCount,
      inCartCount,
      availabilityStatus,
      expectedAvailableAt: at,
      expectedAvailableMessage: at ? expectedMessage(at, now) : null,
    });
  }

  return result;
}

// Earliest planned return among copies that are already handed over (ACTIVE) and not yet due.
// CONFIRMED bookings have no end time, so they add nothing here.
async function nextExpectedReturn(prisma: PrismaService, toolIds: number[], now: Date) {
  const soonest = new Map<number, Date>();
  if (toolIds.length === 0) return soonest;

  const rows = await prisma.bookingItem.findMany({
    where: {
      toolId: { in: toolIds },
      toolUnit: { status: ToolUnitStatus.RENTED },
      booking: { status: BookingStatus.ACTIVE, endTime: { gt: now } },
    },
    select: { toolId: true, booking: { select: { endTime: true } } },
  });

  for (const row of rows) {
    const end = row.booking.endTime;
    if (!end) continue;
    const current = soonest.get(row.toolId);
    if (!current || end < current) soonest.set(row.toolId, end);
  }

  return soonest;
}

function expectedMessage(at: Date, now: Date) {
  const minutes = Math.max(1, Math.ceil((at.getTime() - now.getTime()) / 60_000));
  const amount =
    minutes < 60
      ? arabicCount(minutes, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة')
      : minutes < 60 * 24
        ? arabicCount(Math.ceil(minutes / 60), 'ساعة', 'ساعتين', 'ساعات', 'ساعة')
        : arabicCount(Math.ceil(minutes / (60 * 24)), 'يوم', 'يومين', 'أيام', 'يوم');

  return `يُتوقَّع توفر نسخة خلال ${amount}`;
}

function arabicCount(n: number, one: string, two: string, few: string, many: string) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}
