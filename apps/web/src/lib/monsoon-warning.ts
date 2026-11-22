import { isMonsoonDate, type RouteTag } from '@apex/contracts';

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
