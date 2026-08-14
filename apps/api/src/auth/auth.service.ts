import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import { users, type Database, type User as UserRow } from '@apex/db';
import { InjectDatabase } from '@api/database/database.module';
import type {
  AuthenticatedUser,
  GoogleProfile,
  JwtPayload,
} from './auth.types';

@Injectable()
export class AuthService {
  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly jwtService: JwtService,
  ) {}

  async findById(id: string): Promise<AuthenticatedUser | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row ? toAuthenticatedUser(row) : null;
  }

  /**
   * One account per Google identity: a returning rider updates their row rather
   * than gaining a second one, so their uploaded routes stay attached.
   */
  async upsertFromGoogle(profile: GoogleProfile): Promise<AuthenticatedUser> {
    const [row] = await this.db
      .insert(users)
      .values({
        googleId: profile.googleId,
        name: profile.name,
        email: profile.email,
        avatarUrl: profile.avatarUrl,
      })
      .onConflictDoUpdate({
        target: users.googleId,
        set: {
          name: profile.name,
          email: profile.email,
          avatarUrl: profile.avatarUrl,
        },
      })
      .returning();

    return toAuthenticatedUser(row);
  }

  /**
   * Signs the session JWT. Only the user id goes in — the guard re-reads the
   * rider on every request, so there is nothing to keep in sync.
   */
  issueSessionToken(user: AuthenticatedUser): string {
    const payload: JwtPayload = { sub: user.id };
    return this.jwtService.sign(payload);
  }
}

/** Narrows a `users` row to the contract's shape — `google_id` never leaves the API. */
export function toAuthenticatedUser(row: UserRow): AuthenticatedUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarUrl: row.avatarUrl,
  };
}
