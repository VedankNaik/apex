import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, type SQL } from 'drizzle-orm';
import {
  rideReports,
  rides,
  routes,
  withoutDeleted,
  type Database,
  type RideReport as RideReportRow,
} from '@apex/db';
import type { Ride, RideInput, Route } from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';
import { RoutesService } from '@api/routes/routes.service';

@Injectable()
export class RidesService {
  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly routesService: RoutesService,
  ) {}

  /**
   * Logs another Ride of a live route. A contributor may ride their own route
   * too. A Ride sent again under the client-made `id` it was logged with comes
   * back as it is, so a resend never logs it twice.
   */
  async log(userId: string, routeId: string, input: RideInput): Promise<Ride> {
    const [live] = await this.db
      .select({ id: routes.id })
      .from(routes)
      .where(withoutDeleted(routes, eq(routes.id, routeId)));
    if (!live) throw new NotFoundException(`Route ${routeId} not found`);

    const [ride] = await this.db
      .insert(rides)
      .values({ id: input.id, userId, routeId, rideDate: input.rideDate })
      .onConflictDoNothing({ target: rides.id })
      .returning();
    if (!ride) return this.resent(userId, routeId, input.id);
    // Read after the insert, so the ridden count includes this Ride.
    return toRide(ride, null, await this.routesService.get(routeId));
  }

  /** The Ride an earlier send already logged under `id`, if it is this Member's Ride of this route. */
  private async resent(
    userId: string,
    routeId: string,
    id: string | undefined,
  ): Promise<Ride> {
    const [existing] = id
      ? await this.db
          .select({ userId: rides.userId, routeId: rides.routeId })
          .from(rides)
          .where(eq(rides.id, id))
      : [];
    if (!id || existing?.userId !== userId || existing.routeId !== routeId) {
      throw new ConflictException(`Ride ${id} is already taken`);
    }
    return this.get(userId, id);
  }

  /** The Member's Rides of live routes, newest ride date first, each with its report. */
  async list(userId: string): Promise<Ride[]> {
    const rows = await this.selectRides(eq(rides.userId, userId)).orderBy(
      desc(rides.rideDate),
      desc(rides.createdAt),
      desc(rides.id),
    );

    const routeIds = [...new Set(rows.map(({ ride }) => ride.routeId))];
    const byId = new Map(
      (await this.routesService.getMany(routeIds)).map((r) => [r.id, r]),
    );
    return rows.flatMap(({ ride, report }) => {
      const route = byId.get(ride.routeId);
      return route ? [toRide(ride, report, route)] : [];
    });
  }

  /** One of the Member's own Rides of a live route. Anyone else's is not found. */
  async get(userId: string, rideId: string): Promise<Ride> {
    const { ride, report } = await this.findOwn(userId, rideId);
    return toRide(ride, report, await this.routesService.get(ride.routeId));
  }

  /** Throws not found unless the Ride is the Member's own and its route is live. */
  async requireOwn(userId: string, rideId: string): Promise<void> {
    await this.findOwn(userId, rideId);
  }

  /** Deletes one of the Member's own Rides, and its report with it. Anyone else's is not found. */
  async delete(userId: string, rideId: string): Promise<void> {
    const deleted = await this.db
      .delete(rides)
      .where(and(eq(rides.id, rideId), eq(rides.userId, userId)))
      .returning({ id: rides.id });
    if (deleted.length === 0) {
      throw new NotFoundException(`Ride ${rideId} not found`);
    }
  }

  private async findOwn(userId: string, rideId: string) {
    const [row] = await this.selectRides(
      and(eq(rides.id, rideId), eq(rides.userId, userId)),
    );
    if (!row) throw new NotFoundException(`Ride ${rideId} not found`);
    return row;
  }

  /** Rides of live routes matching `where`, each with its report if it has one. */
  private selectRides(where: SQL | undefined) {
    return this.db
      .select({ ride: rides, report: rideReports })
      .from(rides)
      .innerJoin(routes, eq(routes.id, rides.routeId))
      .leftJoin(rideReports, eq(rideReports.rideId, rides.id))
      .where(withoutDeleted(routes, where));
  }
}

function toRide(
  row: { id: string; rideDate: string; createdAt: Date },
  report: RideReportRow | null,
  route: Route,
): Ride {
  return {
    id: row.id,
    rideDate: row.rideDate,
    route,
    report: report && {
      id: report.id,
      text: report.text,
      createdAt: report.createdAt.toISOString(),
    },
    createdAt: row.createdAt.toISOString(),
  };
}
