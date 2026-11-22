import { Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { rides, routes, withoutDeleted, type Database } from '@apex/db';
import type { Ride, RideInput, Route } from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';
import { RoutesService } from '@api/routes/routes.service';

@Injectable()
export class RidesService {
  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly routesService: RoutesService,
  ) {}

  /** Logs another Ride of a live route. A contributor may ride their own route too. */
  async log(userId: string, routeId: string, input: RideInput): Promise<Ride> {
    const [live] = await this.db
      .select({ id: routes.id })
      .from(routes)
      .where(withoutDeleted(routes, eq(routes.id, routeId)));
    if (!live) throw new NotFoundException(`Route ${routeId} not found`);

    const [ride] = await this.db
      .insert(rides)
      .values({ userId, routeId, rideDate: input.rideDate })
      .returning();
    // Read after the insert, so the ridden count includes this Ride.
    return toRide(ride, await this.routesService.get(routeId));
  }

  /** The Member's Rides of live routes, newest ride date first. */
  async list(userId: string): Promise<Ride[]> {
    const rows = await this.db
      .select({ ride: rides })
      .from(rides)
      .innerJoin(routes, eq(routes.id, rides.routeId))
      .where(withoutDeleted(routes, eq(rides.userId, userId)))
      .orderBy(desc(rides.rideDate), desc(rides.createdAt), desc(rides.id));

    const routeIds = [...new Set(rows.map(({ ride }) => ride.routeId))];
    const byId = new Map(
      (await this.routesService.getMany(routeIds)).map((r) => [r.id, r]),
    );
    return rows.flatMap(({ ride }) => {
      const route = byId.get(ride.routeId);
      return route ? [toRide(ride, route)] : [];
    });
  }

  /** Deletes one of the Member's own Rides. Anyone else's is not found. */
  async delete(userId: string, rideId: string): Promise<void> {
    const deleted = await this.db
      .delete(rides)
      .where(and(eq(rides.id, rideId), eq(rides.userId, userId)))
      .returning({ id: rides.id });
    if (deleted.length === 0) {
      throw new NotFoundException(`Ride ${rideId} not found`);
    }
  }
}

function toRide(
  row: { id: string; rideDate: string; createdAt: Date },
  route: Route,
): Ride {
  return {
    id: row.id,
    rideDate: row.rideDate,
    route,
    createdAt: row.createdAt.toISOString(),
  };
}
