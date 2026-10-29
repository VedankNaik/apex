import { MAX_PAGE_SIZE, type PaginationMeta } from '@apex/contracts';

/** The query key every page of a contributor's uploads is cached under. */
export function contributorRoutesKey(contributorId: string) {
  return ['routes', { contributorId }] as const;
}

/** The `GET /routes` query for one page of a contributor's uploads, newest first. */
export function contributorRoutesQuery(contributorId: string, offset: number) {
  return { contributorId, limit: MAX_PAGE_SIZE, offset };
}

/** Where the page after `meta` starts, or undefined once every route is in. */
export function nextPageOffset(meta: PaginationMeta): number | undefined {
  const next = meta.offset + meta.limit;
  return next < meta.total ? next : undefined;
}
