import { z } from 'zod';
import { uuidSchema } from './common';

/** The signed-in rider, as returned by `GET /auth/me`. */
export const userSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  email: z.string().email(),
  avatarUrl: z.string().url().nullable(),
});

/**
 * The uploader of a route, shown to anyone browsing. Deliberately not `userSchema`
 * minus a field: email must never reach an anonymous rider.
 */
export const contributorSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  avatarUrl: z.string().url().nullable(),
});

/**
 * A contributor's public page: who they are and how many live routes they have.
 * Built from `contributorSchema`, never `userSchema`, so email can't ride along.
 */
export const contributorProfileSchema = contributorSchema.extend({
  routeCount: z.number().int().nonnegative(),
});

/** A reference to one contributor by id — the `:id` path param. */
export const contributorIdSchema = z.object({ id: uuidSchema });

export type ContributorProfile = z.infer<typeof contributorProfileSchema>;
export type User = z.infer<typeof userSchema>;
export type Contributor = z.infer<typeof contributorSchema>;
