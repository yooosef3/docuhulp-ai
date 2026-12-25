import type { Facts } from '../rules/facts';
import { buildOverview } from './overview';

const FACTS: Facts = {
  monthlyRent: { value: 1450, position: 4 },
  deposit: { value: { amount: 4350, monthsStated: 3 }, position: 6 },
  termMonths: { value: 12, position: 3 },
};

describe('buildOverview', () => {
  it('summarises the extracted facts and cites their clauses', () => {
    const overview = buildOverview({
      docType: 'rental_contract',
      pageCount: 1,
      facts: FACTS,
      alertCounts: { high: 2, medium: 3, low: 0 },
    });
    expect(overview?.text).toContain('Dutch rental contract of 1 page.');
    expect(overview?.text).toContain('The monthly rent is €1,450 [4].');
    expect(overview?.text).toContain(
      'The deposit is €4,350 (3 months of rent) [6].',
    );
    expect(overview?.text).toContain('fixed term of 12 months [3].');
    expect(overview?.text).toContain('found 5 alerts (2 high, 3 medium)');
    expect(overview?.cited).toEqual([3, 4, 6]);
  });

  it('works when no facts were found', () => {
    const overview = buildOverview({
      docType: 'rental_contract',
      pageCount: null,
      facts: null,
      alertCounts: { high: 0, medium: 0, low: 0 },
    });
    expect(overview?.text).toBe(
      'This looks like a Dutch rental contract. The automatic checks found no alerts.',
    );
    expect(overview?.cited).toEqual([]);
  });

  it('returns null for other document types', () => {
    const overview = buildOverview({
      docType: 'unknown',
      pageCount: 2,
      facts: null,
      alertCounts: { high: 0, medium: 0, low: 0 },
    });
    expect(overview).toBe(null);
  });
});
