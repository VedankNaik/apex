import { isMonsoonDate, MONSOON_MONTHS, type RouteTag } from '@apex/contracts';

/**
 * Whether a ride on `date` needs the monsoon warning: the route is tagged
 * "Avoid monsoon" under Best season and the date falls in a monsoon month.
 * Worked out from the tags alone; no forecast is involved.
 */
export function needsMonsoonWarning(tags: RouteTag[], date: string): boolean {
  const avoidsMonsoon = tags.some(
    (tag) => tag.categorySlug === 'best-season' && tag.slug === 'avoid-monsoon',
  );
  return avoidsMonsoon && isMonsoonDate(date);
}

const monthName = new Intl.DateTimeFormat('en-IN', { month: 'long', timeZone: 'UTC' });

/** The monsoon's first and last month, as the warning names them: `June to September`. */
export function monsoonMonthsLabel(): string {
  const name = (month: number) => monthName.format(new Date(Date.UTC(2000, month - 1, 1)));
  return `${name(MONSOON_MONTHS[0])} to ${name(MONSOON_MONTHS[MONSOON_MONTHS.length - 1])}`;
}
