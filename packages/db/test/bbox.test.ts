import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { routes } from '@db/schema';
import { intersectsBbox, withoutDeleted, type BoundingBox } from '@db/query';
import { createUser } from './fixtures';
import { openTestDb, resetDatabase } from './test-db';

const { db, close } = openTestDb();

/** Roughly the Western Ghats stretch south of Pune. */
const WESTERN_GHATS: BoundingBox = { minLon: 73.3, minLat: 18.3, maxLon: 74.0, maxLat: 18.9 };

/**
 * The planner only prefers an index once the table is big enough to make a seq
 * scan expensive, so this suite seeds a realistically sized table.
 */
beforeAll(async () => {
  await resetDatabase(db);
  const user = await createUser(db);

  await db.execute(sql`
    INSERT INTO "routes" ("user_id", "name", "geometry", "distance_km", "elevation_gain_m", "gpx_url")
    SELECT ${user.id},
           'Seeded route ' || i,
           ST_SetSRID(
             ST_MakeLine(
               ST_MakePoint(68 + (i % 300) * 0.1, 8 + (i % 250) * 0.1),
               ST_MakePoint(68 + (i % 300) * 0.1 + 0.04, 8 + (i % 250) * 0.1 + 0.04)
             ), 4326),
           42.0, 300, 'https://storage.test/gpx/' || i || '.gpx'
    FROM generate_series(1, 4000) AS i
  `);
  await db.execute(sql`ANALYZE "routes"`);
}, 120_000);

afterAll(close);

async function explain(query: {
  toSQL: () => { sql: string; params: unknown[] };
}): Promise<string> {
  const compiled = query.toSQL();
  const { rows } = await db.execute<{ 'QUERY PLAN': string }>(
    sql.raw(`EXPLAIN (ANALYZE, BUFFERS) ${inlineParams(compiled.sql, compiled.params)}`),
  );
  return rows.map((row) => row['QUERY PLAN']).join('\n');
}

/** EXPLAIN takes no bind parameters, so numeric placeholders are substituted inline. */
function inlineParams(text: string, params: unknown[]): string {
  return text.replace(/\$(\d+)/g, (_, index: string) => {
    const value = params[Number(index) - 1];
    if (typeof value !== 'number') throw new Error(`Refusing to inline non-numeric param ${value}`);
    return String(value);
  });
}

describe('bounding box queries', () => {
  // `&&` compares bounding boxes, so a match means "could be in view", not
  // "provably crosses the box". The map only needs the former.
  it('returns routes whose extent overlaps the box, and nothing outside it', async () => {
    const found = await db
      .select({ name: routes.name })
      .from(routes)
      .where(withoutDeleted(routes, intersectsBbox(routes.geometry, WESTERN_GHATS)));

    expect(found.length).toBeGreaterThan(0);

    const outside = await db
      .select({ name: routes.name })
      .from(routes)
      .where(
        withoutDeleted(
          routes,
          intersectsBbox(routes.geometry, { minLon: 20, minLat: 40, maxLon: 21, maxLat: 41 }),
        ),
      );
    expect(outside).toHaveLength(0);
  });

  it('is served by the GIST index rather than a sequential scan', async () => {
    const plan = await explain(
      db
        .select({ id: routes.id })
        .from(routes)
        .where(intersectsBbox(routes.geometry, WESTERN_GHATS)),
    );

    expect(plan).toContain('routes_geometry_idx');
    expect(plan).not.toContain('Seq Scan on routes');
  });
});
