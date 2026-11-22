import { Injectable, NotFoundException } from '@nestjs/common';
import { desc, eq, lte } from 'drizzle-orm';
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

  /**
   * Writes the report on one of the Member's Rides, replacing the one already
   * there unless that one was written later. Returns the Ride with whichever
   * report it now holds.
   */
  async save(
    userId: string,
    rideId: string,
    input: RideReportInput,
  ): Promise<Ride> {
    await this.ridesService.requireOwn(userId, rideId);
    const now = new Date();
    // A device clock running ahead can't make a report outrank every later edit.
    const writtenAt =
      input.writtenAt && new Date(input.writtenAt) < now
        ? new Date(input.writtenAt)
        : now;
    await this.db
      .insert(rideReports)
      .values({ rideId, text: input.text, writtenAt })
      .onConflictDoUpdate({
        target: rideReports.rideId,
        set: { text: input.text, writtenAt },
        setWhere: lte(rideReports.writtenAt, writtenAt),
      });
    return this.ridesService.get(userId, rideId);
  }

  /** Removes the report on one of the Member's Rides. A Ride without one is left as it is. */
  async delete(userId: string, rideId: string): Promise<Ride> {
    await this.ridesService.requireOwn(userId, rideId);
    await this.db.delete(rideReports).where(eq(rideReports.rideId, rideId));
    return this.ridesService.get(userId, rideId);
  }
}
