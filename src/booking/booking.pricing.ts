import { RentalType } from '../generated/prisma/client.js';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export function unitPrice(
  rentalType: RentalType,
  prices: { hourlyPrice: number; dailyPrice: number },
) {
  return rentalType === RentalType.HOURLY ? prices.hourlyPrice : prices.dailyPrice;
}

export function sumBy<T>(list: T[], pick: (item: T) => number) {
  return list.reduce((sum, item) => sum + pick(item), 0);
}

export function percentOf(amount: number, percent: number) {
  return Math.round((amount * percent) / 100);
}

// Splits total into `parts` integers that add up exactly to total.
export function splitEvenly(total: number, parts: number): number[] {
  const base = Math.floor(total / parts);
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
  return Math.max(minimumFee, Math.round(km * pricePerKm));
}

// Technician fee is charged once per distinct tool; a tool without a fee blocks the request.
export function technicianFeeFor(tools: { id: number; name: string; technicianFee: number }[]) {
  const unique = [...new Map(tools.map((t) => [t.id, t])).values()];
  return {
    fee: unique.reduce((sum, t) => sum + t.technicianFee, 0),
    toolsWithoutFee: unique.filter((t) => t.technicianFee <= 0).map((t) => t.name),
  };
}
