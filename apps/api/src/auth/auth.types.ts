import type { User } from '@apex/contracts';

/** What the guard puts on `req.user` — the contract's user, so `/auth/me` can return it as-is. */
export type AuthenticatedUser = User;

/** Claims Apex signs into the session JWT. `sub` is the `users.id` UUID. */
export interface JwtPayload {
  sub: string;
}

/** A Google profile reduced to the fields Apex stores. */
export interface GoogleProfile {
  googleId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}
