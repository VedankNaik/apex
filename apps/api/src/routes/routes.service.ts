import { randomUUID } from 'node:crypto';
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  asc,
  avg,
  count,
  countDistinct,
  desc,
  eq,
  inArray,
  max,
  sql,
  type SQL,
} from 'drizzle-orm';
import {
  intersectsBbox,
  kmFrom,
  reviews,
  rideReports,
  rides,
  routes,
  routeTags,
  tagCategories,
  tagValues,
  users,
  withinKmOf,
  withoutDeleted,
  type Database,
  type Route as RouteRow,
  type User,
} from '@apex/db';
import {
  DEFAULT_NEAR_ME_RADIUS_KM,
  type ListRoutesQuery,
  type PaginationMeta,
  type PlannedRoute,
  type RatingSummary,
  type Route,
  type RouteTag,
  type UploadRouteMetadata,
} from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';
import { GpxStorage } from '@api/storage/gpx-storage';
import { LinkImportService } from '@api/link-import/link-import.service';
import { RoutingService } from '@api/routing/routing.service';
import { TagsService } from '@api/tags/tags.service';
import type { LonLat } from '@api/routing/providers';
import { parseGpx, type RouteGeometry } from './gpx';
import {
  ROUTE_CREATED,
  ROUTE_DELETED,
  type RouteCreatedEvent,
  type RouteDeletedEvent,
} from './routes.events';

@Injectable()
export class RoutesService {
  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly storage: GpxStorage,
    private readonly tags: TagsService,
    private readonly routing: RoutingService,
    private readonly linkImport: LinkImportService,
    private readonly events: EventEmitter2,
  ) {}

  /**
   * One page of live routes with the total ignoring the page window: newest
   * first, or nearest first when searched `near` a point.
   */
  async list(
    query: ListRoutesQuery,
  ): Promise<{ data: Route[]; meta: PaginationMeta }> {
    const { near } = query;
    const where = withoutDeleted(
      routes,
      query.bbox && intersectsBbox(routes.geometry, query.bbox),
      query.tags && this.carriesAllTags(query.tags),
      query.contributorId ? eq(routes.userId, query.contributorId) : undefined,
      near &&
        withinKmOf(
          routes.geometry,
          near,
          query.radiusKm ?? DEFAULT_NEAR_ME_RADIUS_KM,
        ),
    );
    const away = near && kmFrom(routes.geometry, near);

    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select({
          route: routes,
          contributor: users,
          awayKm: away ?? sql<null>`null`,
        })
        .from(routes)
        .innerJoin(users, eq(users.id, routes.userId))
        .where(where)
        .orderBy(
          ...(away
            ? [asc(away), asc(routes.id)]
            : [desc(routes.createdAt), desc(routes.id)]),
        )
        .limit(query.limit)
        .offset(query.offset),
      this.db.select({ total: count() }).from(routes).where(where),
    ]);

    const listed = await this.toRoutes(rows);
    return {
      data: listed.map((route, i) => {
        const awayKm = rows[i].awayKm;
        return awayKm === null
          ? route
          : { ...route, awayKm: Math.round(awayKm * 10) / 10 };
      }),
      meta: { total, limit: query.limit, offset: query.offset },
    };
  }

  /** A live route by id. */
  async get(id: string): Promise<Route> {
    const rows = await this.selectRoutes(
      withoutDeleted(routes, eq(routes.id, id)),
    );
    const [route] = await this.toRoutes(rows);
    if (!route) throw new NotFoundException(`Route ${id} not found`);
    return route;
  }

  /** The live routes among `ids`, in the order given. Unknown and deleted ids are skipped. */
  async getMany(ids: string[]): Promise<Route[]> {
    if (ids.length === 0) return [];
    const rows = await this.selectRoutes(
      withoutDeleted(routes, inArray(routes.id, ids)),
    );
    const byId = new Map((await this.toRoutes(rows)).map((r) => [r.id, r]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }

  /**
   * Publishes an uploaded GPX file as a new route. A file recorded without
   * elevation gets it from the lookup; if that fails the upload fails, rather
   * than saving a route with made-up numbers.
   */
  async create(
    contributorId: string,
    metadata: UploadRouteMetadata,
    file: Buffer,
  ): Promise<Route> {
    // A retried upload gets its route back before anything is parsed or stored.
    const published = await this.findByClientId(contributorId, metadata);
    if (published) return published;

    const parsed = parseGpx(file);
    const route =
      parsed.elevationsM === null
        ? await this.routing.withElevation(parsed)
        : parsed;
    return this.createFromGeometry(contributorId, metadata, route, file);
  }

  /**
   * Plans a road-following route and stores its generated GPX, the way an
   * upload is stored. Nothing is stored if routing or elevation fails.
   */
  async plan(waypoints: LonLat[]): Promise<PlannedRoute> {
    const { route, gpx } = await this.routing.plan(waypoints);
    const gpxUrl = await this.storage.put(`plans/${randomUUID()}.gpx`, gpx);
    return { ...route, gpxUrl };
  }

  /**
   * Plans the route behind a Google Maps directions link: the places are read
   * from the link, then routed and stored like any plan.
   */
  async importLink(link: string): Promise<PlannedRoute> {
    return this.plan(await this.linkImport.waypoints(link));
  }

  /**
   * Publishes a route from its path and stats, plus the GPX stored for download.
   * Every source (GPX upload today) ends here. Every check that can reject the
   * request runs before the file is stored, so a bad request leaves no orphan
   * object behind. A database failure after the upload still can — v1 accepts
   * that rather than adding a storage delete for a rare case.
   */
  async createFromGeometry(
    contributorId: string,
    metadata: UploadRouteMetadata,
    { geometry, distanceKm, elevationGainM, elevationsM }: RouteGeometry,
    gpx: Buffer,
  ): Promise<Route> {
    const tagValueIds = await this.tags.resolveRefs(metadata.tags);
    await this.tags.requireEveryCategory(metadata.tags);

    // Minted here so the stored object can be keyed by the route it belongs to.
    const id = randomUUID();
    const gpxUrl = await this.storage.put(`routes/${id}.gpx`, gpx);

    try {
      await this.insertRoute(
        id,
        contributorId,
        metadata,
        geometry,
        {
          distanceKm,
          elevationGainM,
          elevationsM,
          gpxUrl,
        },
        tagValueIds,
      );
    } catch (error) {
      // The same upload landed twice at once and the other one won. Its route is the answer.
      const winner = isUniqueViolation(error)
        ? await this.findByClientId(contributorId, metadata)
        : null;
      if (winner) return winner;
      throw error;
    }

    this.events.emit(ROUTE_CREATED, {
      routeId: id,
      contributorId,
    } satisfies RouteCreatedEvent);
    return this.get(id);
  }

  /** The live route this contributor already published under the upload's `clientId`, if any. */
  private async findByClientId(
    contributorId: string,
    { clientId }: UploadRouteMetadata,
  ): Promise<Route | null> {
    if (!clientId) return null;
    const rows = await this.selectRoutes(
      withoutDeleted(
        routes,
        eq(routes.userId, contributorId),
        eq(routes.clientId, clientId),
      ),
    );
    return (await this.toRoutes(rows))[0] ?? null;
  }

  private async insertRoute(
    id: string,
    contributorId: string,
    metadata: UploadRouteMetadata,
    geometry: RouteGeometry['geometry'],
    stats: Pick<
      RouteGeometry,
      'distanceKm' | 'elevationGainM' | 'elevationsM'
    > & { gpxUrl: string },
    tagValueIds: string[],
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(routes).values({
        id,
        userId: contributorId,
        clientId: metadata.clientId,
        name: metadata.name,
        description: metadata.description || null,
        geometry,
        ...stats,
      });
      // A Recording was ridden as it was recorded. In the same transaction, so a
      // resend that finds the route by its clientId finds this Ride logged too.
      if (metadata.rideDate) {
        await tx.insert(rides).values({
          userId: contributorId,
          routeId: id,
          rideDate: metadata.rideDate,
        });
      }
      if (tagValueIds.length > 0) {
        await tx
          .insert(routeTags)
          .values(
            tagValueIds.map((tagValueId) => ({ routeId: id, tagValueId })),
          );
      }
    });
  }

  /**
   * Soft-deletes a route its contributor uploaded (ADR-0009). The ownership
   * check rides on the `UPDATE` itself, so a concurrent delete can't slip
   * between check and write; the follow-up read only picks 403 over 404.
   */
  async delete(id: string, contributorId: string): Promise<void> {
    const deleted = await this.db
      .update(routes)
      .set({ deletedAt: new Date() })
      .where(
        withoutDeleted(
          routes,
          eq(routes.id, id),
          eq(routes.userId, contributorId),
        ),
      )
      .returning({ id: routes.id });

    if (deleted.length === 0) {
      const [live] = await this.db
        .select({ id: routes.id })
        .from(routes)
        .where(withoutDeleted(routes, eq(routes.id, id)));
      if (live)
        throw new ForbiddenException(
          'Only its contributor can delete this route',
        );
      throw new NotFoundException(`Route ${id} not found`);
    }

    this.events.emit(ROUTE_DELETED, {
      routeId: id,
      contributorId,
    } satisfies RouteDeletedEvent);
  }

  private selectRoutes(where: SQL) {
    return this.db
      .select({ route: routes, contributor: users })
      .from(routes)
      .innerJoin(users, eq(users.id, routes.userId))
      .where(where);
  }

  private async toRoutes(
    rows: { route: RouteRow; contributor: User }[],
  ): Promise<Route[]> {
    const routeIds = rows.map(({ route }) => route.id);
    const [tagsByRoute, ratingsByRoute, riddenCounts, latestReportDates] =
      await Promise.all([
        this.tagsFor(routeIds),
        this.ratingsFor(routeIds),
        this.riddenCountsFor(routeIds),
        this.latestReportDatesFor(routeIds),
      ]);
    return rows.map(({ route, contributor }) => ({
      id: route.id,
      name: route.name,
      description: route.description,
      geometry: route.geometry,
      distanceKm: route.distanceKm,
      elevationGainM: route.elevationGainM,
      elevationsM: route.elevationsM,
      gpxUrl: route.gpxUrl,
      tags: tagsByRoute.get(route.id) ?? [],
      // Picked field by field — the contributor's email must never be listed.
      contributor: {
        id: contributor.id,
        name: contributor.name,
        avatarUrl: contributor.avatarUrl,
      },
      rating: ratingsByRoute.get(route.id) ?? { average: null, count: 0 },
      riddenCount: riddenCounts.get(route.id) ?? 0,
      latestReportDate: latestReportDates.get(route.id) ?? null,
      createdAt: route.createdAt.toISOString(),
    }));
  }

  /** Each reviewed route's average rating (to one decimal place) and review count. */
  private async ratingsFor(
    routeIds: string[],
  ): Promise<Map<string, RatingSummary>> {
    const byRoute = new Map<string, RatingSummary>();
    if (routeIds.length === 0) return byRoute;

    const rows = await this.db
      .select({
        routeId: reviews.routeId,
        average: avg(reviews.rating),
        count: count(),
      })
      .from(reviews)
      .where(inArray(reviews.routeId, routeIds))
      .groupBy(reviews.routeId);

    for (const { routeId, average, count: total } of rows) {
      byRoute.set(routeId, {
        average:
          average === null ? null : Math.round(Number(average) * 10) / 10,
        count: total,
      });
    }
    return byRoute;
  }

  /** How many Rides each ridden route has. */
  private async riddenCountsFor(
    routeIds: string[],
  ): Promise<Map<string, number>> {
    if (routeIds.length === 0) return new Map();

    const rows = await this.db
      .select({ routeId: rides.routeId, total: count() })
      .from(rides)
      .where(inArray(rides.routeId, routeIds))
      .groupBy(rides.routeId);
    return new Map(rows.map(({ routeId, total }) => [routeId, total]));
  }

  /** The ride date of each reported route's newest Ride report. */
  private async latestReportDatesFor(
    routeIds: string[],
  ): Promise<Map<string, string>> {
    if (routeIds.length === 0) return new Map();

    const rows = await this.db
      .select({ routeId: rides.routeId, latest: max(rides.rideDate) })
      .from(rideReports)
      .innerJoin(rides, eq(rides.id, rideReports.rideId))
      .where(inArray(rides.routeId, routeIds))
      .groupBy(rides.routeId);
    return new Map(
      rows.flatMap(({ routeId, latest }) =>
        latest === null ? [] : [[routeId, latest]],
      ),
    );
  }

  /**
   * Routes tagged with every slug. Counts distinct slugs rather than tags, since
   * a slug like `moderate` names a value in more than one category.
   */
  private carriesAllTags(slugs: string[]): SQL {
    const unique = [...new Set(slugs)];
    return inArray(
      routes.id,
      this.db
        .select({ routeId: routeTags.routeId })
        .from(routeTags)
        .innerJoin(tagValues, eq(tagValues.id, routeTags.tagValueId))
        .where(inArray(tagValues.slug, unique))
        .groupBy(routeTags.routeId)
        .having(eq(countDistinct(tagValues.slug), unique.length)),
    );
  }

  /** Each route's tags, in taxonomy display order. */
  private async tagsFor(routeIds: string[]): Promise<Map<string, RouteTag[]>> {
    const byRoute = new Map<string, RouteTag[]>();
    if (routeIds.length === 0) return byRoute;

    const rows = await this.db
      .select({
        routeId: routeTags.routeId,
        id: tagValues.id,
        label: tagValues.label,
        slug: tagValues.slug,
        categorySlug: tagCategories.slug,
      })
      .from(routeTags)
      .innerJoin(tagValues, eq(tagValues.id, routeTags.tagValueId))
      .innerJoin(tagCategories, eq(tagCategories.id, tagValues.categoryId))
      .where(inArray(routeTags.routeId, routeIds))
      .orderBy(asc(tagCategories.sortOrder), asc(tagValues.sortOrder));

    for (const { routeId, ...tag } of rows) {
      const tags = byRoute.get(routeId) ?? [];
      tags.push(tag);
      byRoute.set(routeId, tags);
    }
    return byRoute;
  }
}

/** Postgres `23505`, which drizzle wraps as the `cause` of its own error. */
function isUniqueViolation(error: unknown): boolean {
  const code = (e: unknown) => (e as { code?: unknown } | null)?.code;
  return (
    code(error) === '23505' ||
    code((error as { cause?: unknown } | null)?.cause) === '23505'
  );
}
