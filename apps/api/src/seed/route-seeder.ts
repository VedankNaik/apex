import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import {
  routes,
  routeTags,
  seedTagTaxonomy,
  users,
  withoutDeleted,
  type Database,
} from '@apex/db';
import { InjectDatabase } from '@api/database/database.module';
import { parseGpx } from '@api/routes/gpx';
import { GpxStorage } from '@api/storage/gpx-storage';
import { TagsService } from '@api/tags/tags.service';
import { seedRoutes, type SeedRoute } from './seed-routes';

/**
 * Owner of every seed route. The Google id is a sentinel Google never issues
 * (real subjects are numeric), so no sign-in can claim this account.
 */
const SEED_CONTRIBUTOR = {
  googleId: 'apex-seed',
  name: 'Apex',
  email: 'seed@apex.invalid',
};

/** UUIDv5 namespace for seed route ids. Changing it re-mints every seeded route. */
const SEED_ROUTE_NAMESPACE = '6f1c2a4e-9b7d-4e1a-8c3f-2d5e7a9b0c14';

@Injectable()
export class RouteSeeder {
  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly storage: GpxStorage,
    private readonly tags: TagsService,
  ) {}

  /**
   * Writes the tag taxonomy and every seed route. Idempotent: a route's id is
   * derived from its slug, so a re-run updates it in place instead of adding a
   * duplicate. A seed route its contributor deleted stays deleted.
   */
  async seed(): Promise<number> {
    await seedTagTaxonomy(this.db);
    const contributorId = await this.upsertContributor();
    for (const route of seedRoutes) {
      await this.upsertRoute(contributorId, route);
    }
    return seedRoutes.length;
  }

  private async upsertContributor(): Promise<string> {
    const [{ id }] = await this.db
      .insert(users)
      .values(SEED_CONTRIBUTOR)
      .onConflictDoUpdate({
        target: users.googleId,
        set: { name: sql`excluded.name` },
      })
      .returning({ id: users.id });
    return id;
  }

  private async upsertRoute(
    contributorId: string,
    route: SeedRoute,
  ): Promise<void> {
    const file = await readFile(join(__dirname, 'gpx', `${route.slug}.gpx`));
    const { geometry, distanceKm, elevationGainM, elevationsM } =
      parseGpx(file);
    const tagValueIds = await this.tags.resolveRefs(route.tags);

    // Keyed like an upload, so the object sits where a contributor's would.
    const id = seedRouteId(route.slug);
    const gpxUrl = await this.storage.put(`routes/${id}.gpx`, file);

    await this.db.transaction(async (tx) => {
      const upserted = await tx
        .insert(routes)
        .values({
          id,
          userId: contributorId,
          name: route.name,
          description: route.description,
          geometry,
          distanceKm,
          elevationGainM,
          elevationsM,
          gpxUrl,
        })
        .onConflictDoUpdate({
          target: routes.id,
          set: {
            name: sql`excluded.name`,
            description: sql`excluded.description`,
            geometry: sql`excluded.geometry`,
            distanceKm: sql`excluded.distance_km`,
            elevationGainM: sql`excluded.elevation_gain_m`,
            elevationsM: sql`excluded.elevations_m`,
            gpxUrl: sql`excluded.gpx_url`,
          },
          setWhere: withoutDeleted(routes),
        })
        .returning({ id: routes.id });
      if (upserted.length === 0) return;

      await tx.delete(routeTags).where(eq(routeTags.routeId, id));
      await tx
        .insert(routeTags)
        .values(tagValueIds.map((tagValueId) => ({ routeId: id, tagValueId })));
    });
  }
}

/** A UUIDv5 (RFC 9562) of the slug — the same slug always yields the same id. */
function seedRouteId(slug: string): string {
  const hash = createHash('sha1')
    .update(Buffer.from(SEED_ROUTE_NAMESPACE.replace(/-/g, ''), 'hex'))
    .update(slug)
    .digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}
