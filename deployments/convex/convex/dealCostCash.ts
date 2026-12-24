import { BASIS_POINTS, daysBetween, multiplyDivide } from './dealCostMoney';

export type CashEvent = { date: string; amountCnyMinor: number };

const DAYS_PER_YEAR = 365;

// Interest is charged only while the deal has paid out more than it has received.
export const financeDeal = (
  events: readonly CashEvent[],
  basisPointsPerYear: number,
) => {
  const ordered = [...events].sort((first, second) =>
    first.date.localeCompare(second.date),
  );
  let balance = 0;
  let peakCashCnyMinor = 0;
  let owedMinorDays = 0n;
  for (const [index, event] of ordered.entries()) {
    balance += event.amountCnyMinor;
    const nextDate = ordered[index + 1]?.date ?? event.date;
    const days = daysBetween(event.date, nextDate);
    if (days > 0 && balance < 0) {
      peakCashCnyMinor = Math.max(peakCashCnyMinor, -balance);
      owedMinorDays += BigInt(-balance) * BigInt(days);
    }
  }
  const denominator = BigInt(BASIS_POINTS * DAYS_PER_YEAR);
  return {
    peakCashCnyMinor,
    financeCnyMinor: Number(
      (owedMinorDays * BigInt(basisPointsPerYear) * 2n + denominator) /
        (denominator * 2n),
    ),
  };
};

export const shareOf = (amount: number, basisPoints: number) =>
  multiplyDivide([amount, basisPoints], [BASIS_POINTS]);
