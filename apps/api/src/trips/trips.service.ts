import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  and,
  asc,
  type SQL,
  count,
  countDistinct,
  desc,
  eq,
  inArray,
  sql,
} from 'drizzle-orm';
import {
  routes,
  tripEntries,
  trips,
  users,
  withoutDeleted,
  type Database,
  type Trip as TripRow,
} from '@apex/db';
import {
  SHARE_TOKEN_BYTES,
  type SharedTrip,
  type Trip,
  type TripDaysBody,
  type TripStartDateBody,
  type TripEntry,
  type TripSummary,
} from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';
import { TagsService } from '@api/tags/tags.service';

/** The handle `db.transaction` gives its callback. */
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * A Member's Trips. Every method takes the Member's id and acts only on their
 * own Trips; another Member's Trip is not found, so its existence never shows.
 */
@Injectable()
export class TripsService {
  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly tags: TagsService,
  ) {}

  /** The Member's Trips, most recently changed first, with how big each is. */
  async list(userId: string): Promise<TripSummary[]> {
    const rows = await this.db
      .select({
        id: trips.id,
        name: trips.name,
        updatedAt: trips.updatedAt,
        dayCount: countDistinct(tripEntries.day),
        routeCount: count(tripEntries.id),
      })
      .from(trips)
      .leftJoin(tripEntries, eq(tripEntries.tripId, trips.id))
      .where(eq(trips.userId, userId))
      .groupBy(trips.id)
      .orderBy(desc(trips.updatedAt), desc(trips.id));
    return rows.map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  async create(userId: string, name: string): Promise<Trip> {
    const [trip] = await this.db
      .insert(trips)
      .values({ userId, name })
      .returning();
    return toTrip(trip, []);
  }

  async get(userId: string, tripId: string): Promise<Trip> {
    return this.withDays(await this.owned(userId, tripId));
  }

  async rename(userId: string, tripId: string, name: string): Promise<Trip> {
    const [trip] = await this.db
      .update(trips)
      .set({ name })
      .where(ownedTrip(userId, tripId))
      .returning();
    if (!trip) throw tripNotFound(tripId);
    return this.withDays(trip);
  }

  /**
   * Sets the date of day 1, or with null takes it off. A save `basedOn` an
   * older copy of the Trip is refused, as for its days.
   */
  async setStartDate(
    userId: string,
    tripId: string,
    { startDate, basedOn }: TripStartDateBody,
  ): Promise<Trip> {
    const trip = await this.db.transaction(async (tx) => {
      await lockUnchanged(tx, userId, tripId, basedOn);
      const [updated] = await tx
        .update(trips)
        .set({ startDate })
        .where(eq(trips.id, tripId))
        .returning();
      return updated;
    });
    return this.withDays(trip);
  }

  /**
   * Replaces the Trip's days in full. Each Route must be live, or already in
   * the Trip: a Route its contributor deleted stays until the Member takes it
   * out, but can't be added anew. A save `basedOn` an older copy of the Trip
   * is refused, so one device never quietly undoes another's change.
   */
  async setDays(
    userId: string,
    tripId: string,
    { days, basedOn }: TripDaysBody,
  ): Promise<Trip> {
    const trip = await this.db.transaction(async (tx) => {
      await lockUnchanged(tx, userId, tripId, basedOn);

      const wanted = [...new Set(days.flat())];
      if (wanted.length > 0) {
        const [live, kept] = await Promise.all([
          tx
            .select({ id: routes.id })
            .from(routes)
            .where(withoutDeleted(routes, inArray(routes.id, wanted))),
          tx
            .select({ id: tripEntries.routeId })
            .from(tripEntries)
            .where(eq(tripEntries.tripId, tripId)),
        ]);
        const allowed = new Set([...live, ...kept].map(({ id }) => id));
        if (wanted.some((id) => !allowed.has(id))) {
          throw new UnprocessableEntityException(
            'Some of these routes can’t be added: they don’t exist or were deleted.',
          );
        }
      }

      await tx.delete(tripEntries).where(eq(tripEntries.tripId, tripId));
      const entries = days.flatMap((routeIds, i) =>
        routeIds.map((routeId, position) => ({
          tripId,
          routeId,
          day: i + 1,
          position,
        })),
      );
      if (entries.length > 0) await tx.insert(tripEntries).values(entries);

      // Counts as a change to the Trip, so it moves to the top of the list.
      const [touched] = await tx
        .update(trips)
        .set({ updatedAt: sql`now()` })
        .where(eq(trips.id, tripId))
        .returning();
      return touched;
    });
    return this.withDays(trip);
  }

  /** Gives the Trip a share link, keeping the one it has if it has one. */
  async share(userId: string, tripId: string): Promise<Trip> {
    const [trip] = await this.db
      .update(trips)
      .set({
        shareToken: sql`coalesce(${trips.shareToken}, ${newShareToken()})`,
      })
      .where(ownedTrip(userId, tripId))
      .returning();
    if (!trip) throw tripNotFound(tripId);
    return this.withDays(trip);
  }

  /** Turns the Trip's share link off: the old link stops opening it. */
  async unshare(userId: string, tripId: string): Promise<Trip> {
    const [trip] = await this.db
      .update(trips)
      .set({ shareToken: null })
      .where(ownedTrip(userId, tripId))
      .returning();
    if (!trip) throw tripNotFound(tripId);
    return this.withDays(trip);
  }

  /** The Trip shared under `token`, as anyone with the link sees it. */
  async getShared(token: string): Promise<SharedTrip> {
    const [row] = await this.db
      .select({ trip: trips, owner: users })
      .from(trips)
      .innerJoin(users, eq(users.id, trips.userId))
      .where(eq(trips.shareToken, token));
    if (!row) throw shareLinkNotFound();
    const { days, updatedAt, name, startDate } = await this.withDays(row.trip);
    return {
      name,
      startDate,
      // Picked field by field: the owner's email must never be shared.
      owner: {
        id: row.owner.id,
        name: row.owner.name,
        avatarUrl: row.owner.avatarUrl,
      },
      days,
      updatedAt,
    };
  }

  /**
   * Copies the Trip shared under `token` into a new Trip of the Member's own,
   * with the same name and start date, as a group rides the same days.
   * Routes deleted since are left out, and so is any day they leave empty.
   */
  async copyShared(userId: string, token: string): Promise<Trip> {
    const [source] = await this.db
      .select()
      .from(trips)
      .where(eq(trips.shareToken, token));
    if (!source) throw shareLinkNotFound();
    const { days } = await this.withDays(source);
    const kept = days
      .map((day) => day.filter((entry) => entry.route !== null))
      .filter((day) => day.length > 0);

    const copy = await this.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(trips)
        .values({ userId, name: source.name, startDate: source.startDate })
        .returning();
      const entries = kept.flatMap((day, i) =>
        day.map(({ routeId }, position) => ({
          tripId: created.id,
          routeId,
          day: i + 1,
          position,
        })),
      );
      if (entries.length > 0) await tx.insert(tripEntries).values(entries);
      return created;
    });
    return this.withDays(copy);
  }

  async delete(userId: string, tripId: string): Promise<void> {
    const deleted = await this.db
      .delete(trips)
      .where(ownedTrip(userId, tripId))
      .returning({ id: trips.id });
    if (deleted.length === 0) throw tripNotFound(tripId);
  }

  private async owned(userId: string, tripId: string): Promise<TripRow> {
    const [trip] = await this.db
      .select()
      .from(trips)
      .where(ownedTrip(userId, tripId));
    if (!trip) throw tripNotFound(tripId);
    return trip;
  }

  /** The Trip with its days. A deleted Route's entry comes back with no route. */
  private async withDays(trip: TripRow): Promise<Trip> {
    const rows = await this.db
      .select({
        day: tripEntries.day,
        routeId: tripEntries.routeId,
        route: {
          id: routes.id,
          name: routes.name,
          distanceKm: routes.distanceKm,
          elevationGainM: routes.elevationGainM,
          geometry: routes.geometry,
          gpxUrl: routes.gpxUrl,
        },
      })
      .from(tripEntries)
      .leftJoin(
        routes,
        withoutDeleted(routes, eq(routes.id, tripEntries.routeId)),
      )
      .where(eq(tripEntries.tripId, trip.id))
      .orderBy(asc(tripEntries.day), asc(tripEntries.position));

    const tagsByRoute = await this.tags.forRoutes([
      ...new Set(rows.flatMap(({ route }) => (route ? [route.id] : []))),
    ]);
    const days: TripEntry[][] = [];
    for (const { day, routeId, route } of rows) {
      (days[day - 1] ??= []).push({
        routeId,
        route: route && { ...route, tags: tagsByRoute.get(route.id) ?? [] },
      });
    }
    return toTrip(trip, days);
  }
}

function toTrip(trip: TripRow, days: TripEntry[][]): Trip {
  return {
    id: trip.id,
    name: trip.name,
    startDate: trip.startDate,
    days,
    shareToken: trip.shareToken,
    createdAt: trip.createdAt.toISOString(),
    updatedAt: trip.updatedAt.toISOString(),
  };
}

/**
 * Locks the Member's own Trip for an edit, refusing it when the Trip has
 * changed since the copy `basedOn` names.
 */
async function lockUnchanged(
  tx: Transaction,
  userId: string,
  tripId: string,
  basedOn: string | undefined,
): Promise<void> {
  const [owned] = await tx
    .select({ updatedAt: trips.updatedAt })
    .from(trips)
    .where(ownedTrip(userId, tripId))
    .for('update');
  if (!owned) throw tripNotFound(tripId);
  // Compared as the API hands it out: to the millisecond.
  if (basedOn && owned.updatedAt.toISOString() !== basedOn) {
    throw new ConflictException(
      'This trip changed on another device. Reload it and try again.',
    );
  }
}

/** The Trip, if it is the Member's own. */
function ownedTrip(userId: string, tripId: string): SQL {
  return and(eq(trips.id, tripId), eq(trips.userId, userId))!;
}

/** A new share token, in the shape `shareTokenSchema` accepts. */
function newShareToken(): string {
  return randomBytes(SHARE_TOKEN_BYTES).toString('base64url');
}

function shareLinkNotFound(): NotFoundException {
  return new NotFoundException(
    'This share link no longer works. Ask whoever shared it for a new one.',
  );
}

function tripNotFound(tripId: string): NotFoundException {
  return new NotFoundException(`Trip ${tripId} not found`);
}
