import { Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { routes, savedRoutes, withoutDeleted, type Database } from '@apex/db';
import type { Route } from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';
import { RoutesService } from '@api/routes/routes.service';

@Injectable()
export class SavedRoutesService {
  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly routesService: RoutesService,
  ) {}

  /** A Member's saved routes, most recently saved first. Deleted routes drop off. */
  async list(userId: string): Promise<Route[]> {
    const rows = await this.db
      .select({ routeId: savedRoutes.routeId })
      .from(savedRoutes)
      .where(eq(savedRoutes.userId, userId))
      .orderBy(desc(savedRoutes.createdAt), desc(savedRoutes.routeId));
    return this.routesService.getMany(rows.map((row) => row.routeId));
  }

  /** Saves a live route. Saving it again changes nothing. */
  async save(userId: string, routeId: string): Promise<void> {
    const [live] = await this.db
      .select({ id: routes.id })
      .from(routes)
      .where(withoutDeleted(routes, eq(routes.id, routeId)));
    if (!live) throw new NotFoundException(`Route ${routeId} not found`);

    await this.db
      .insert(savedRoutes)
      .values({ userId, routeId })
      .onConflictDoNothing();
  }

  /** Removes a save. Un-saving a route that isn't saved changes nothing. */
  async unsave(userId: string, routeId: string): Promise<void> {
    await this.db
      .delete(savedRoutes)
      .where(
        and(eq(savedRoutes.userId, userId), eq(savedRoutes.routeId, routeId)),
      );
  }
}
