import { BookingStatus } from '../common/enums/booking_status.js';
import { DamageLevel } from '../common/enums/damage_Level.js';
import { DeliveryMethod } from '../common/enums/delivery_method.js';
import { RentalType } from '../common/enums/rental_type.js';

export interface GeoPoint {
  lat: number;
  lng: number;
}

// The smallest note is 5 lira (C32). Only cash movements (Payment rows) are rounded, each one on its
// own (27 → 25, 252 → 250); booking lines keep their exact values (C84).
export function roundCash(amount: number) {
  return Math.round(amount / 5) * 5;
}

export function unitPrice(
  rentalType: RentalType,
  prices: { hourlyPrice: number; dailyPrice: number },
) {
  return rentalType === RentalType.HOURLY ? prices.hourlyPrice : prices.dailyPrice;
}

// Rent of one line or package: rate × number of units, no cap (C78).
export function rentalPrice(
  rentalType: RentalType,
  prices: { hourlyPrice: number; dailyPrice: number },
  duration: number,
) {
  return unitPrice(rentalType, prices) * duration;
}

export function sumBy<T>(list: T[], pick: (item: T) => number) {
  return list.reduce((sum, item) => sum + pick(item), 0);
}

// Percentage of a money amount, kept as a whole number (used for the protection fee).
export function percentOf(amount: number, percent: number) {
  return Math.round((amount * percent) / 100);
}

// Splits a total into `parts` whole numbers that add up exactly to total; the remainder goes to the first share.
export function splitEvenly(total: number, parts: number): number[] {
  const base = Math.floor(total / parts);
  const shares = Array<number>(parts).fill(base);
  shares[0] += total - base * parts;
  return shares;
}

/** Prisma Decimal JSON is a string; APIs must expose plain numbers for the frontend Zod contract. */
export function asCoord(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function serializeDelivery<T extends { latitude?: unknown; longitude?: unknown } | null | undefined>(
  delivery: T,
): T {
  if (!delivery) return delivery;
  return {
    ...delivery,
    latitude: asCoord(delivery.latitude),
    longitude: asCoord(delivery.longitude),
  };
}

// Shown only while the booking is confirmed and the tool has not been handed over.
// "On the way" waits until the admin has saved a driver.
export function handoverStatusMessage(booking: {
  status: BookingStatus | string;
  deliveryMethod: DeliveryMethod | string;
  delivery?: unknown;
}): string | null {
  if (booking.status !== BookingStatus.CONFIRMED) return null;

  if (booking.deliveryMethod === DeliveryMethod.PICKUP) {
    return 'شركتنا في انتظارك لاستلام طلبك!';
  }

  if (booking.deliveryMethod === DeliveryMethod.DELIVERY) {
    return readDriverName(booking.delivery) ? 'طلبك في الطريق إليك!' : 'سيتم توصيل طلبك إليك';
  }

  return null;
}

function readDriverName(delivery: unknown) {
  if (!delivery || typeof delivery !== 'object' || !('driverName' in delivery)) return '';
  const name = delivery.driverName;
  return typeof name === 'string' ? name.trim() : '';
}

export function haversineKm(a: GeoPoint, b: GeoPoint) {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// max(minimumDeliveryFee, km × pricePerKm) on the straight-line distance (C47).
export function tripFee(km: number, pricePerKm: number, minimumFee: number) {
  return Math.round(Math.max(minimumFee, km * pricePerKm));
}

const HOUR = 3_600_000;

// No fee within the grace period; after it, every started hour counts
// (from the original end time) at dailyPrice / 24 (C30, C31, C35).
export function lateFeeFor(endTime: Date, returnTime: Date, dailyPrice: number, graceMinutes: number) {
  const lateMs = returnTime.getTime() - endTime.getTime();
  if (lateMs <= graceMinutes * 60_000) return { lateHours: 0, lateFee: 0 };

  const lateHours = Math.ceil(lateMs / HOUR);
  return { lateHours, lateFee: Math.round((lateHours * dailyPrice) / 24) };
}

// The deposit is kept on major damage, or on minor damage when no protection was paid (C13, C23).
export function isDepositKept(damageLevel: DamageLevel, protectionFee: number) {
  return (
    damageLevel === DamageLevel.MAJOR || (damageLevel === DamageLevel.MINOR && protectionFee === 0)
  );
}

export interface ReturnChargeLine {
  depositAmountAtBooking: number;
  protectionFeeAtBooking: number;
  dailyPriceAtBooking: number;
  damageLevel: DamageLevel;
}

export interface ReturnLineCharge {
  lateFee: number;
  lateHours: number;
  depositKept: boolean;
}

// Late fee and deposit decision for every returned line. No database and no services.
// returnTimes[i] is the time line i actually came back.
export function computeReturnTotals(
  lines: ReturnChargeLine[],
  endTime: Date,
  returnTimes: Date[],
  graceMinutes: number,
) {
  const perLine: ReturnLineCharge[] = lines.map((line, index) => {
    const late = lateFeeFor(endTime, returnTimes[index], line.dailyPriceAtBooking, graceMinutes);
    return {
      lateFee: late.lateFee,
      lateHours: late.lateHours,
      depositKept: isDepositKept(line.damageLevel, line.protectionFeeAtBooking),
    };
  });

  const lateTotal = sumBy(perLine, (line) => line.lateFee);
  const refundTotal = sumBy(
    lines.filter((_, index) => !perLine[index].depositKept),
    (line) => line.depositAmountAtBooking,
  );
  const depositTotal = sumBy(lines, (line) => line.depositAmountAtBooking);

  return { lateTotal, refundTotal, depositTotal, lines: perLine };
}

// The rental clock starts at handover (C99): hourly = N hours, daily = N × 24 hours.
export function rentalEndTime(start: Date, rentalType: RentalType, duration: number) {
  const hours = rentalType === RentalType.HOURLY ? duration : duration * 24;
  return new Date(start.getTime() + hours * HOUR);
}
