import { z } from 'zod';

/** Every resource id in Apex is a UUID — see the shared base columns in `@apex/db`. */
export const uuidSchema = z.string().uuid();

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `YYYY-MM-DD` naming a real day — `2026-11-31` is not one. */
function isCalendarDate(value: string): boolean {
  const match = CALENDAR_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** A day with no time or zone, `YYYY-MM-DD`, such as a ride date. */
export const calendarDateSchema = z
  .string()
  .refine(isCalendarDate, 'Expected a date as YYYY-MM-DD');

/** Lowercase, hyphen-separated words — unanchored, so other patterns can embed it. */
export const SLUG_PATTERN = '[a-z0-9]+(?:-[a-z0-9]+)*';

/** A tag value's stable identifier, e.g. `ghat-road`. */
export const slugSchema = z
  .string()
  .min(1)
  .regex(new RegExp(`^${SLUG_PATTERN}$`), 'Expected a lowercase, hyphen-separated slug');

export const longitudeSchema = z.number().min(-180).max(180);
export const latitudeSchema = z.number().min(-90).max(90);

/**
 * A map viewport in WGS 84 degrees. Mirrors the `BoundingBox` type `@apex/db`
 * takes, so a parsed query goes straight into the spatial filter.
 */
export const boundingBoxSchema = z
  .object({
    minLon: longitudeSchema,
    minLat: latitudeSchema,
    maxLon: longitudeSchema,
    maxLat: latitudeSchema,
  })
  .refine((box) => box.minLon <= box.maxLon && box.minLat <= box.maxLat, {
    message: 'bbox minimums must not exceed their maximums',
  });

export type BoundingBox = z.infer<typeof boundingBoxSchema>;

/**
 * A query param carrying several numbers joined by commas, such as a box or a
 * point — one param rather than one per number, so they travel together.
 */
function numberListParam(count: number, message: string) {
  return z.string().transform((value, ctx) => {
    const parts = value.split(',');
    const numbers = parts.map((part) => (part.trim() === '' ? Number.NaN : Number(part)));
    if (parts.length !== count || numbers.some((n) => !Number.isFinite(n))) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message });
      return z.NEVER;
    }
    return numbers;
  });
}

/** `?bbox=minLon,minLat,maxLon,maxLat`. */
export const bboxQueryParamSchema = numberListParam(
  4,
  'bbox must be four numbers: "minLon,minLat,maxLon,maxLat"',
)
  .transform(([minLon, minLat, maxLon, maxLat]) => ({ minLon, minLat, maxLon, maxLat }))
  .pipe(boundingBoxSchema);

/** `?near=lon,lat` — a point as `[longitude, latitude]`, the order geometry uses. */
export const pointQueryParamSchema = numberListParam(2, 'near must be two numbers: "lon,lat"').pipe(
  z.tuple([longitudeSchema, latitudeSchema]),
);

/**
 * A query or form field that may arrive once or repeated. Express hands over a
 * bare string for `?tags=a` and an array for `?tags=a&tags=b`; callers only ever
 * see the array.
 */
export function stringListParam(item: z.ZodString) {
  return z
    .union([item, z.array(item)])
    .transform((value) => (Array.isArray(value) ? value : [value]));
}

/**
 * A numeric param carried by a URL. The union is what makes this worth a helper:
 * `z.coerce.number()` alone accepts `unknown`, which would leave the client's
 * call site untyped — the union pins the input to `string | number` while the
 * coercion inside handles the string a real request arrives as.
 *
 * `bounds` receives the coercing schema so a caller cannot forget to coerce.
 */
export function numericParam(bounds: (schema: z.ZodNumber) => z.ZodNumber) {
  return z.union([z.number(), z.string()]).pipe(bounds(z.coerce.number()));
}
