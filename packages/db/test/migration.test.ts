import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { migrationsFolder } from '@db/migrate';
import { openTestDb } from './test-db';

const { db, close } = openTestDb();

afterAll(close);

type ColumnRow = {
  column_name: string;
  udt_name: string;
  is_nullable: 'YES' | 'NO';
  column_default: string | null;
};

async function columnsOf(table: string): Promise<Map<string, ColumnRow>> {
  const { rows } = await db.execute<ColumnRow>(sql`
    SELECT column_name, udt_name, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = ${table}
  `);
  return new Map(rows.map((row) => [row.column_name, row]));
}

/** The type as Postgres renders it, e.g. `geometry(LineString,4326)` — richer than `udt_name`. */
async function formattedTypeOf(table: string, column: string): Promise<string | undefined> {
  const { rows } = await db.execute<{ type: string }>(sql`
    SELECT format_type(a.atttypid, a.atttypmod) AS type
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = ${table} AND a.attname = ${column}
  `);
  return rows[0]?.type;
}

type IndexRow = { index_name: string; method: string; columns: string[] };

async function indexesOf(table: string): Promise<Map<string, IndexRow>> {
  const { rows } = await db.execute<IndexRow>(sql`
    SELECT i.relname AS index_name,
           am.amname AS method,
           array_agg(a.attname::text ORDER BY a.attnum)::text[] AS columns
    FROM pg_index x
    JOIN pg_class c ON c.oid = x.indrelid
    JOIN pg_class i ON i.oid = x.indexrelid
    JOIN pg_am am ON am.oid = i.relam
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY (x.indkey)
    WHERE c.relname = ${table}
    GROUP BY i.relname, am.amname
  `);
  return new Map(rows.map((row) => [row.index_name, row]));
}

describe('migration', () => {
  it('enables the postgis extension', async () => {
    const { rows } = await db.execute<{ extname: string }>(
      sql`SELECT extname FROM pg_extension WHERE extname = 'postgis'`,
    );
    expect(rows).toHaveLength(1);
  });
});

describe('users table', () => {
  it('has the base columns every table shares', async () => {
    const columns = await columnsOf('users');

    expect(columns.get('id')).toMatchObject({
      udt_name: 'uuid',
      is_nullable: 'NO',
      column_default: 'gen_random_uuid()',
    });
    expect(columns.get('created_at')).toMatchObject({ udt_name: 'timestamptz', is_nullable: 'NO' });
    expect(columns.get('updated_at')).toMatchObject({ udt_name: 'timestamptz', is_nullable: 'NO' });
  });

  it('has the Google identity columns', async () => {
    const columns = await columnsOf('users');

    expect(columns.get('google_id')).toMatchObject({ udt_name: 'text', is_nullable: 'NO' });
    expect(columns.get('name')).toMatchObject({ udt_name: 'text', is_nullable: 'NO' });
    expect(columns.get('email')).toMatchObject({ udt_name: 'text', is_nullable: 'NO' });
    expect(columns.get('avatar_url')).toMatchObject({ udt_name: 'text', is_nullable: 'YES' });
  });
});

describe('routes table', () => {
  it('has the base columns every table shares', async () => {
    const columns = await columnsOf('routes');

    expect(columns.get('id')).toMatchObject({
      udt_name: 'uuid',
      is_nullable: 'NO',
      column_default: 'gen_random_uuid()',
    });
    expect(columns.get('created_at')).toMatchObject({ udt_name: 'timestamptz', is_nullable: 'NO' });
    expect(columns.get('updated_at')).toMatchObject({ udt_name: 'timestamptz', is_nullable: 'NO' });
  });

  it('stores geometry as a PostGIS LineString in WGS 84', async () => {
    expect(await formattedTypeOf('routes', 'geometry')).toBe('geometry(LineString,4326)');
    expect((await columnsOf('routes')).get('geometry')).toMatchObject({ is_nullable: 'NO' });
  });

  it('has the route detail columns, with description optional', async () => {
    const columns = await columnsOf('routes');

    expect(columns.get('user_id')).toMatchObject({ udt_name: 'uuid', is_nullable: 'NO' });
    expect(columns.get('name')).toMatchObject({ udt_name: 'text', is_nullable: 'NO' });
    expect(columns.get('description')).toMatchObject({ udt_name: 'text', is_nullable: 'YES' });
    expect(columns.get('gpx_url')).toMatchObject({ udt_name: 'text', is_nullable: 'NO' });
    expect(columns.get('distance_km')).toMatchObject({ udt_name: 'float8', is_nullable: 'NO' });
    expect(columns.get('elevation_gain_m')).toMatchObject({ udt_name: 'int4', is_nullable: 'NO' });
  });

  it('carries a nullable deleted_at so routes are soft-deleted', async () => {
    expect((await columnsOf('routes')).get('deleted_at')).toMatchObject({
      udt_name: 'timestamptz',
      is_nullable: 'YES',
    });
  });
});

describe('tag taxonomy tables', () => {
  it('gives tag_categories a name and a slug', async () => {
    const columns = await columnsOf('tag_categories');

    expect(columns.get('id')).toMatchObject({ udt_name: 'uuid', is_nullable: 'NO' });
    expect(columns.get('name')).toMatchObject({ udt_name: 'text', is_nullable: 'NO' });
    expect(columns.get('slug')).toMatchObject({ udt_name: 'text', is_nullable: 'NO' });
  });

  it('gives tag_values a category, a label and a slug', async () => {
    const columns = await columnsOf('tag_values');

    expect(columns.get('id')).toMatchObject({ udt_name: 'uuid', is_nullable: 'NO' });
    expect(columns.get('category_id')).toMatchObject({ udt_name: 'uuid', is_nullable: 'NO' });
    expect(columns.get('label')).toMatchObject({ udt_name: 'text', is_nullable: 'NO' });
    expect(columns.get('slug')).toMatchObject({ udt_name: 'text', is_nullable: 'NO' });
  });

  it('joins routes to tag values, keyed by the pair', async () => {
    const columns = await columnsOf('route_tags');

    expect(columns.get('route_id')).toMatchObject({ udt_name: 'uuid', is_nullable: 'NO' });
    expect(columns.get('tag_value_id')).toMatchObject({ udt_name: 'uuid', is_nullable: 'NO' });
    expect(columns.get('created_at')).toMatchObject({ udt_name: 'timestamptz', is_nullable: 'NO' });

    const { rows } = await db.execute<{ column_name: string }>(sql`
      SELECT a.attname AS column_name
      FROM pg_constraint con
      JOIN pg_class c ON c.oid = con.conrelid
      JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY (con.conkey)
      WHERE c.relname = 'route_tags' AND con.contype = 'p'
      ORDER BY a.attname
    `);
    expect(rows.map((row) => row.column_name)).toEqual(['route_id', 'tag_value_id']);
  });
});

describe('indexes', () => {
  it('indexes route geometry with GIST so bbox queries stay off a seq scan', async () => {
    expect((await indexesOf('routes')).get('routes_geometry_idx')).toMatchObject({
      method: 'gist',
      columns: ['geometry'],
    });
  });

  it('indexes the columns every route query filters on', async () => {
    const indexes = await indexesOf('routes');

    expect(indexes.get('routes_user_id_idx')).toMatchObject({
      method: 'btree',
      columns: ['user_id'],
    });
    expect(indexes.get('routes_deleted_at_idx')).toMatchObject({
      method: 'btree',
      columns: ['deleted_at'],
    });
  });

  it('indexes route_tags by route so tag joins stay cheap', async () => {
    expect((await indexesOf('route_tags')).get('route_tags_route_id_idx')).toMatchObject({
      method: 'btree',
      columns: ['route_id'],
    });
  });
});

describe('hand-written migration SQL', () => {
  const initMigration = readFileSync(join(migrationsFolder, '0000_init.sql'), 'utf8');

  it('enables PostGIS before the first table is created', () => {
    const extensionAt = initMigration.indexOf('CREATE EXTENSION IF NOT EXISTS postgis');
    const firstTableAt = initMigration.indexOf('CREATE TABLE');

    expect(extensionAt).toBeGreaterThanOrEqual(0);
    expect(extensionAt).toBeLessThan(firstTableAt);
  });

  it('gives every table with updated_at a trigger to maintain it', async () => {
    const { rows: tables } = await db.execute<{ relname: string }>(sql`
      SELECT c.relname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'updated_at' AND a.attnum > 0
      WHERE n.nspname = 'public' AND c.relkind = 'r'
    `);
    const { rows: triggered } = await db.execute<{ relname: string }>(sql`
      SELECT c.relname
      FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      WHERE NOT t.tgisinternal AND t.tgname LIKE '%_set_updated_at'
    `);

    const withTrigger = new Set(triggered.map((row) => row.relname));
    const missing = tables.map((row) => row.relname).filter((name) => !withTrigger.has(name));

    expect(missing).toEqual([]);
  });
});
