import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  and,
  asc,
  count,
  countDistinct,
  desc,
  eq,
  inArray,
  or,
  type SQL,
} from 'drizzle-orm';
import {
  intersectsBbox,
  routes,
  routeTags,
  tagCategories,
  tagValues,
  users,
  withoutDeleted,
  type Database,
  type Route as RouteRow,
  type User,
} from '@apex/db';
import type {
  ListRoutesQuery,
  PaginationMeta,
  Route,
  RouteTag,
  UploadRouteMetadata,
} from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';
import { GpxStorage } from '@api/storage/gpx-storage';
import { parseGpx } from './gpx';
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
    private readonly events: EventEmitter2,
  ) {}

  /** One page of live routes, newest first, with the total ignoring the page window. */
  async list(
    query: ListRoutesQuery,
  ): Promise<{ data: Route[]; meta: PaginationMeta }> {
    const where = withoutDeleted(
      routes,
      query.bbox && intersectsBbox(routes.geometry, query.bbox),
      query.tags && this.carriesAllTags(query.tags),
      query.contributorId ? eq(routes.userId, query.contributorId) : undefined,
    );

    const [rows, [{ total }]] = await Promise.all([
      this.selectRoutes(where)
        .orderBy(desc(routes.createdAt), desc(routes.id))
        .limit(query.limit)
        .offset(query.offset),
      this.db.select({ total: count() }).from(routes).where(where),
    ]);

    return {
      data: await this.toRoutes(rows),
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

  /**
   * Publishes an uploaded GPX as a new route. Every check that can reject the
   * upload runs before the file is stored, so a bad request leaves no orphan
   * object behind. A database failure after the upload still can — v1 accepts
   * that rather than adding a storage delete for a rare case.
   */
  async create(
    contributorId: string,
    metadata: UploadRouteMetadata,
    file: Buffer,
  ): Promise<Route> {
    const { geometry, distanceKm, elevationGainM } = parseGpx(file);
    const tagValueIds = await this.resolveTagRefs(metadata.tags);

    // Minted here so the stored object can be keyed by the route it belongs to.
    const id = randomUUID();
    const gpxUrl = await this.storage.put(`routes/${id}.gpx`, file);

    await this.db.transaction(async (tx) => {
      await tx.insert(routes).values({
        id,
        userId: contributorId,
        name: metadata.name,
        description: metadata.description || null,
        geometry,
        distanceKm,
        elevationGainM,
        gpxUrl,
      });
      if (tagValueIds.length > 0) {
        await tx
          .insert(routeTags)
          .values(
            tagValueIds.map((tagValueId) => ({ routeId: id, tagValueId })),
          );
      }
    });

    this.events.emit(ROUTE_CREATED, {
      routeId: id,
      contributorId,
    } satisfies RouteCreatedEvent);
    return this.get(id);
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

  /** `category/value` references to tag value ids; 400 naming any that don't exist. */
  private async resolveTagRefs(refs: string[]): Promise<string[]> {
    const unique = [...new Set(refs)];
    if (unique.length === 0) return [];

    const rows = await this.db
      .select({
        id: tagValues.id,
        slug: tagValues.slug,
        categorySlug: tagCategories.slug,
      })
      .from(tagValues)
      .innerJoin(tagCategories, eq(tagCategories.id, tagValues.categoryId))
      .where(
        or(
          ...unique.map((ref) => {
            const [categorySlug, slug] = ref.split('/');
            return and(
              eq(tagCategories.slug, categorySlug),
              eq(tagValues.slug, slug),
            );
          }),
        ),
      );

    const idsByRef = new Map(
      rows.map((row) => [`${row.categorySlug}/${row.slug}`, row.id]),
    );
    const unknown = unique.filter((ref) => !idsByRef.has(ref));
    if (unknown.length > 0) {
      throw new BadRequestException(`Unknown tags: ${unknown.join(', ')}`);
    }
    return unique.map((ref) => idsByRef.get(ref) as string);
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
    const tagsByRoute = await this.tagsFor(rows.map(({ route }) => route.id));
    return rows.map(({ route, contributor }) => ({
      id: route.id,
      name: route.name,
      description: route.description,
      geometry: route.geometry,
      distanceKm: route.distanceKm,
      elevationGainM: route.elevationGainM,
      gpxUrl: route.gpxUrl,
      tags: tagsByRoute.get(route.id) ?? [],
      // Picked field by field — the contributor's email must never be listed.
      contributor: {
        id: contributor.id,
        name: contributor.name,
        avatarUrl: contributor.avatarUrl,
      },
      createdAt: route.createdAt.toISOString(),
    }));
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
