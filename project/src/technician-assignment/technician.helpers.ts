import { sumBy } from '../booking/booking.pricing.js';

export function technicianShare(fee: number, ratePercent: number | { toString(): string }) {
  return Math.round((fee * Number(ratePercent)) / 100); // exact; rounding happens on the payout (C33)
}

export function distinctTools<T extends { id: number }>(list: T[]) {
  return [...new Map(list.map((t) => [t.id, t])).values()];
}

// C87: counted once per tool (not per copy). A tool without a fee blocks the request.
export function toolsFee(tools: { name: string; technicianFee: number }[]) {
  return {
    fee: sumBy(tools, (t) => t.technicianFee),
    unsupported: tools.filter((t) => t.technicianFee <= 0).map((t) => t.name),
  };
}