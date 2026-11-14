import { Injectable, NotFoundException } from '@nestjs/common';
import { count, eq } from 'drizzle-orm';
import { routes, users, withoutDeleted, type Database } from '@apex/db';
import type { ContributorProfile } from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';

@Injectable()
export class ContributorsService {
  constructor(@InjectDatabase() private readonly db: Database) {}

  /** A contributor's public profile. Fields are picked one by one — email is never listed. */
  async get(id: string): Promise<ContributorProfile> {
    const [contributor] = await this.db
      .select({ id: users.id, name: users.name, avatarUrl: users.avatarUrl })
      .from(users)
      .where(eq(users.id, id));
    if (!contributor)
      throw new NotFoundException(`Contributor ${id} not found`);

    const [{ routeCount }] = await this.db
      .select({ routeCount: count() })
      .from(routes)
      .where(withoutDeleted(routes, eq(routes.userId, id)));

    return { ...contributor, routeCount };
  }
}
