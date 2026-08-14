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

export type User = z.infer<typeof userSchema>;
export type Contributor = z.infer<typeof contributorSchema>;
