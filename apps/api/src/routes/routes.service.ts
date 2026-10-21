import { Injectable, NotFoundException } from '@nestjs/common';
import {
  asc,
  count,
  countDistinct,
  desc,
  eq,
  inArray,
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
} from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';

@Injectable()
export class RoutesService {
  constructor(@InjectDatabase() private readonly db: Database) {}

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
