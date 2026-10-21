import { Injectable } from '@nestjs/common';
import { asc, count, desc, eq, inArray } from 'drizzle-orm';
import {
  routes,
  routeTags,
  tagCategories,
  tagValues,
  users,
  withoutDeleted,
  type Database,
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
    const where = withoutDeleted(routes);

    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select({ route: routes, contributor: users })
        .from(routes)
        .innerJoin(users, eq(users.id, routes.userId))
        .where(where)
        .orderBy(desc(routes.createdAt), desc(routes.id))
        .limit(query.limit)
        .offset(query.offset),
      this.db.select({ total: count() }).from(routes).where(where),
    ]);

    const tagsByRoute = await this.tagsFor(rows.map(({ route }) => route.id));
    return {
      data: rows.map(({ route, contributor }) => ({
        id: route.id,
        name: route.name,
        description: route.description,
        geometry: route.geometry,
        distanceKm: route.distanceKm,
        elevationGainM: route.elevationGainM,
        gpxUrl: route.gpxUrl,
        tags: tagsByRoute.get(route.id) ?? [],
        contributor: {
          id: contributor.id,
          name: contributor.name,
          avatarUrl: contributor.avatarUrl,
        },
        createdAt: route.createdAt.toISOString(),
      })),
      meta: { total, limit: query.limit, offset: query.offset },
    };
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
