import type { Facts } from '../rules/facts';

export type AlertCounts = { high: number; medium: number; low: number };
export type Overview = { text: string; cited: number[] };

const months = (n: number) => `${n} month${n === 1 ? '' : 's'}`;

const eur = (n: number) =>
  `€${n.toLocaleString('en-GB', { maximumFractionDigits: Number.isInteger(n) ? 0 : 2 })}`;

// "What is this document?" is answered from the facts we already extracted,
// not by the model: a small model invents details here, the facts do not.
export function buildOverview(input: {
  docType: string;
  pageCount: number | null;
  facts: Facts | null;
  alertCounts: AlertCounts;
}): Overview | null {
  if (input.docType !== 'rental_contract') return null;

  const cited = new Set<number>();
  const sentences: string[] = [];
  const add = (text: string, position?: number) => {
    if (position === undefined) {
      sentences.push(`${text}.`);
    } else {
      cited.add(position);
      sentences.push(`${text} [${position}].`);
    }
  };

  const pages = input.pageCount;
  add(
    `This looks like a Dutch rental contract${
      pages ? ` of ${pages} page${pages === 1 ? '' : 's'}` : ''
    }`,
  );

  const f = input.facts;
  if (f?.monthlyRent) {
    add(
      `The monthly rent is ${eur(f.monthlyRent.value)}`,
      f.monthlyRent.position,
    );
  }
  if (f?.deposit) {
    const { amount, monthsStated } = f.deposit.value;
    const depositMonths =
      amount !== undefined && f.monthlyRent
        ? Number((amount / f.monthlyRent.value).toFixed(1))
        : monthsStated;
    const text =
      amount !== undefined
        ? `The deposit is ${eur(amount)}${
            depositMonths !== undefined
              ? ` (${months(depositMonths)} of rent)`
              : ''
          }`
        : `The deposit is ${months(depositMonths ?? 0)} of rent`;
    add(text, f.deposit.position);
  }
  if (f?.termMonths) {
    add(
      `It has a fixed term of ${months(f.termMonths.value)}`,
      f.termMonths.position,
    );
  }
  if (f?.noticeMonths) {
    add(
      `The notice period is ${months(f.noticeMonths.value)}`,
      f.noticeMonths.position,
    );
  }
  if (f?.earlyExitFeeMonths) {
    add(
      `Leaving in the first year costs ${months(f.earlyExitFeeMonths.value)} of rent`,
      f.earlyExitFeeMonths.position,
    );
  }
  if (f?.latePenaltyPerDay) {
    add(
      `A late payment costs ${eur(f.latePenaltyPerDay.value)} per day`,
      f.latePenaltyPerDay.position,
    );
  }

  const { high, medium, low } = input.alertCounts;
  const total = high + medium + low;
  if (total === 0) {
    add('The automatic checks found no alerts');
  } else {
    const parts = [
      high ? `${high} high` : '',
      medium ? `${medium} medium` : '',
      low ? `${low} low` : '',
    ].filter(Boolean);
    add(
      `The automatic checks found ${total} alert${total === 1 ? '' : 's'} (${parts.join(', ')}). See the Alerts panel`,
    );
  }

  return { text: sentences.join(' '), cited: [...cited].sort((a, b) => a - b) };
}
