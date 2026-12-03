import { describe, test, expect } from 'vitest';
const roundToNearest5 = (amount: number): number => Math.round(amount / 5) * 5;
const calculateLateFee = (endTime: Date, actualReturnTime: Date, dailyPrice: number): number => {
const diffMs = actualReturnTime.getTime() - endTime.getTime();
const delayMinutes = Math.floor(diffMs / (1000 * 60));
if (delayMinutes <= 15) return 0;
const billedHours = Math.ceil(delayMinutes / 60);
return billedHours * (dailyPrice / 24);
};
const calculateDepositRefund = (
deposit: number,
damageLevel: 'NONE' | 'MINOR' | 'MAJOR',
protectionFee: number,
): number => {
if (damageLevel === 'MAJOR') return 0;
if (damageLevel === 'MINOR' && protectionFee === 0) return 0;
return deposit;
};
describe('Khan Financial & Business Rules Tests (Vitest)', () => {
test('C32 & C84: تقريب الدفعات لأقرب مضاعف للعدد 5', () => {
expect(roundToNearest5(27)).toBe(25);
expect(roundToNearest5(28)).toBe(30);
expect(roundToNearest5(252)).toBe(250);
expect(roundToNearest5(100)).toBe(100);
});
test('C30, C31, C35: حساب غرامة التأخير وفترة السماح 15 دقيقة', () => {
const end = new Date('2026-12-03T12:00:00Z');
expect(calculateLateFee(end, new Date('2026-12-03T12:15:00Z'), 240)).toBe(0);
expect(calculateLateFee(end, new Date('2026-12-03T12:16:00Z'), 240)).toBe(10);
expect(calculateLateFee(end, new Date('2026-12-03T13:05:00Z'), 240)).toBe(20);
});
test('C13 & C23: قواعد استرداد واحتجاز الوديعة حسب الضرر والحماية', () => {
expect(calculateDepositRefund(500, 'NONE', 0)).toBe(500);
expect(calculateDepositRefund(500, 'MINOR', 20)).toBe(500);
expect(calculateDepositRefund(500, 'MINOR', 0)).toBe(0);
expect(calculateDepositRefund(500, 'MAJOR', 20)).toBe(0);
});
});