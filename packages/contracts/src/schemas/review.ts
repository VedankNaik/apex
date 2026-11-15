import { z } from 'zod';
import { uuidSchema } from './common';
import { contributorSchema } from './user';

export const MIN_RATING = 1;
export const MAX_RATING = 5;
export const MAX_REVIEW_TEXT_LENGTH = 2000;

/** A star rating: a whole number from `MIN_RATING` to `MAX_RATING`. */
export const ratingSchema = z.number().int().min(MIN_RATING).max(MAX_RATING);

/** What a Member sends to review a route: stars, and optionally words. */
export const reviewInputSchema = z.object({
  rating: ratingSchema,
  /** Blank text is stored as no text. */
  text: z.string().trim().max(MAX_REVIEW_TEXT_LENGTH).optional(),
});

export type ReviewInput = z.infer<typeof reviewInputSchema>;

/**
 * A route's rating as shown on cards and detail. The average is null while
 * nobody has rated it, and is rounded to one decimal place.
 */
export const ratingSummarySchema = z.object({
  average: z.number().min(MIN_RATING).max(MAX_RATING).nullable(),
  count: z.number().int().nonnegative(),
});

export type RatingSummary = z.infer<typeof ratingSummarySchema>;

/** One Member's review of a route, as anyone can read it. The author carries no email. */
export const reviewSchema = z.object({
  id: uuidSchema,
  rating: ratingSchema,
  text: z.string().nullable(),
  author: contributorSchema,
  createdAt: z.string().datetime(),
});

export type Review = z.infer<typeof reviewSchema>;
