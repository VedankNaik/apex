import { describe, expect, it } from 'vitest';
import type { RouteTag } from '@apex/contracts';
import { monsoonMonthsLabel, needsMonsoonWarning } from '@/lib/monsoon-warning';

const tag = (categorySlug: string, slug: string, label: string): RouteTag => ({
  id: `${categorySlug}-${slug}`,
  categorySlug,
  slug,
  label,
});

const AVOID_MONSOON = tag('best-season', 'avoid-monsoon', 'Avoid monsoon');
const POST_MONSOON = tag('best-season', 'post-monsoon', 'Post-monsoon');
const GHAT_ROAD = tag('road-type', 'ghat-road', 'Ghat road');

describe('monsoon warning', () => {
  it('warns for a route tagged "Avoid monsoon" on a date in the monsoon', () => {
    expect(needsMonsoonWarning([GHAT_ROAD, AVOID_MONSOON], '2027-07-14')).toBe(true);
  });

  it.each(['2027-06-01', '2027-09-30'])('counts %s as monsoon', (date) => {
    expect(needsMonsoonWarning([AVOID_MONSOON], date)).toBe(true);
  });

  it.each(['2027-05-31', '2027-10-01', '2027-01-15'])('does not warn on %s', (date) => {
    expect(needsMonsoonWarning([AVOID_MONSOON], date)).toBe(false);
  });

  it('does not warn for a route without the tag, even in the monsoon', () => {
    expect(needsMonsoonWarning([GHAT_ROAD, POST_MONSOON], '2027-07-14')).toBe(false);
  });

  it('only counts "Avoid monsoon" from the Best season category', () => {
    const lookalike = tag('difficulty', 'avoid-monsoon', 'Avoid monsoon');
    expect(needsMonsoonWarning([lookalike], '2027-07-14')).toBe(false);
  });
});

describe('monsoon months label', () => {
  it('names the first and last monsoon month', () => {
    expect(monsoonMonthsLabel()).toBe('June to September');
  });
});
