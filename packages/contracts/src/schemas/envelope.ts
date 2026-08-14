import { z } from 'zod';

/**
 * Every response body in Apex is wrapped: `{ data, meta? }` on success and
 * `{ error: { code, message } }` on failure (ADR-0009). These helpers are the
 * only place that shape is written down.
 */

export const paginationMetaSchema = z.object({
  /** Total matching rows, ignoring `limit`/`offset`. */
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
});

export type PaginationMeta = z.infer<typeof paginationMetaSchema>;

export const errorBodySchema = z.object({
  error: z.object({
    /** Machine-readable, e.g. `NOT_FOUND` — mirrors the global exception filter. */
    code: z.string(),
    message: z.string(),
  }),
});

export type ErrorBody = z.infer<typeof errorBodySchema>;

/** A single resource under `data`. */
export function dataEnvelope<T extends z.ZodTypeAny>(data: T) {
  return z.object({ data });
}

/** A page of resources under `data`, with the pagination window under `meta`. */
export function paginatedEnvelope<T extends z.ZodTypeAny>(item: T) {
  return z.object({ data: z.array(item), meta: paginationMetaSchema });
}
