import { DamageLevel, RentalType } from '../generated/prisma/client.js';

export interface GeoPoint {
  lat: number;
  lng: number;
}

// SYP has no coins below 10, so every amount shown to the customer is rounded to the nearest 10.
export function roundToNearestTen(amount: number) {
  return Math.round(amount / 10) * 10;
}

export function unitPrice(
  rentalType: RentalType,
  prices: { hourlyPrice: number; dailyPrice: number },
) {
  return rentalType === RentalType.HOURLY ? prices.hourlyPrice : prices.dailyPrice;
}

// Final rent of one line or package: rate × duration, rounded to 10.
export function rentalPrice(
  rentalType: RentalType,
  prices: { hourlyPrice: number; dailyPrice: number },
  duration: number,
) {
  return roundToNearestTen(unitPrice(rentalType, prices) * duration);
}

export function sumBy<T>(list: T[], pick: (item: T) => number) {
  return list.reduce((sum, item) => sum + pick(item), 0);
}

// Percentage of a money amount, rounded to 10 (used for the protection fee).
export function percentOf(amount: number, percent: number) {
  return roundToNearestTen((amount * percent) / 100);
}

// Splits a total (a multiple of 10) into `parts` multiples of 10 that add up exactly to total;
// the leftover tens go to the first share.
export function splitEvenly(total: number, parts: number): number[] {
  const base = Math.floor(total / 10 / parts) * 10;
  const shares = Array<number>(parts).fill(base);
  shares[0] += total - base * parts;
  return shares;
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

export function tripFee(km: number, pricePerKm: number, minimumFee: number) {
  return roundToNearestTen(Math.max(minimumFee, km * pricePerKm));
}

const HOUR = 3_600_000;
const LATE_GRACE_MINUTES = 15;

// No fee within the 15-minute grace period; after it, every started hour counts
// (from the original end time) at dailyPrice / 24.
export function lateFeeFor(endTime: Date, returnTime: Date, dailyPrice: number) {
  const lateMs = returnTime.getTime() - endTime.getTime();
  if (lateMs <= LATE_GRACE_MINUTES * 60_000) return { lateHours: 0, lateFee: 0 };

  const lateHours = Math.ceil(lateMs / HOUR);
  return { lateHours, lateFee: roundToNearestTen((lateHours * dailyPrice) / 24) };
}

// The deposit is kept on major damage, or on minor damage when no protection was paid.
export function isDepositKept(damageLevel: DamageLevel, protectionFee: number) {
  return (
    damageLevel === DamageLevel.MAJOR || (damageLevel === DamageLevel.MINOR && protectionFee === 0)
  );
}

// The rental clock starts at handover (C99): hourly = N hours, daily = N × 24 hours.
export function rentalEndTime(start: Date, rentalType: RentalType, duration: number) {
  const hours = rentalType === RentalType.HOURLY ? duration : duration * 24;
  return new Date(start.getTime() + hours * HOUR);
}
