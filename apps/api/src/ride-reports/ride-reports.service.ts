import { Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import {
  rideReports,
  rides,
  routes,
  users,
  withoutDeleted,
  type Database,
} from '@apex/db';
import type { Ride, RideReport, RideReportInput } from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';
import { RidesService } from '@api/rides/rides.service';

@Injectable()
export class RideReportsService {
  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly ridesService: RidesService,
  ) {}

  /** A live route's Ride reports, newest ride date first. */
  async list(routeId: string): Promise<RideReport[]> {
    const [live] = await this.db
      .select({ id: routes.id })
      .from(routes)
      .where(withoutDeleted(routes, eq(routes.id, routeId)));
    if (!live) throw new NotFoundException(`Route ${routeId} not found`);

    const rows = await this.db
      .select({ report: rideReports, ride: rides, author: users })
      .from(rideReports)
      .innerJoin(rides, eq(rides.id, rideReports.rideId))
      .innerJoin(users, eq(users.id, rides.userId))
      .where(eq(rides.routeId, routeId))
      .orderBy(
        desc(rides.rideDate),
        desc(rideReports.createdAt),
        desc(rideReports.id),
      );

    return rows.map(({ report, ride, author }) => ({
      id: report.id,
      text: report.text,
      rideDate: ride.rideDate,
      // Picked field by field — the author's email must never be listed.
      author: { id: author.id, name: author.name, avatarUrl: author.avatarUrl },
      createdAt: report.createdAt.toISOString(),
    }));
  }

  /** Writes the report on one of the Member's Rides, replacing the one already there. */
  async save(
    userId: string,
    rideId: string,
    input: RideReportInput,
  ): Promise<Ride> {
    await this.requireOwnLiveRide(userId, rideId);
    await this.db
      .insert(rideReports)
      .values({ rideId, text: input.text })
      .onConflictDoUpdate({
        target: rideReports.rideId,
        set: { text: input.text },
      });
    return this.ridesService.get(userId, rideId);
  }

  /** Removes the report on one of the Member's Rides. A Ride without one is left as it is. */
  async delete(userId: string, rideId: string): Promise<Ride> {
    await this.requireOwnLiveRide(userId, rideId);
    await this.db.delete(rideReports).where(eq(rideReports.rideId, rideId));
    return this.ridesService.get(userId, rideId);
  }

  /** Only a Ride's own Member may touch its report, and only while its route is live. */
  private async requireOwnLiveRide(
    userId: string,
    rideId: string,
  ): Promise<void> {
    const [ride] = await this.db
      .select({ id: rides.id })
      .from(rides)
      .innerJoin(routes, eq(routes.id, rides.routeId))
      .where(
        withoutDeleted(
          routes,
          and(eq(rides.id, rideId), eq(rides.userId, userId)),
        ),
      );
    if (!ride) throw new NotFoundException(`Ride ${rideId} not found`);
  }
}
