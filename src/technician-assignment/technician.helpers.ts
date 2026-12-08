export function technicianShare(fee: number, ratePercent: number | { toString(): string }) {
  return Math.round((fee * Number(ratePercent)) / 100); // exact; rounding happens on the payout (C33)
}

export function distinctTools<T extends { id: number }>(list: T[]) {
  return [...new Map(list.map((t) => [t.id, t])).values()];
}