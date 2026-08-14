import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { routes } from '@db/schema';
import { withoutDeleted } from '@db/query';
import { createRoute, createUser } from './fixtures';
import { openTestDb, resetDatabase } from './test-db';

const { db, close } = openTestDb();

beforeEach(() => resetDatabase(db));

afterAll(close);

describe('withoutDeleted', () => {
  it('hides routes that have been soft-deleted', async () => {
    const user = await createUser(db);
    const live = await createRoute(db, { userId: user.id, name: 'Tamhini Ghat' });
    const removed = await createRoute(db, { userId: user.id, name: 'Withdrawn' });
    await db.update(routes).set({ deletedAt: new Date() }).where(eq(routes.id, removed.id));

    const visible = await db.select().from(routes).where(withoutDeleted(routes));

    expect(visible.map((route) => route.id)).toEqual([live.id]);
  });

  it('keeps the soft-deleted row so it can be audited or restored', async () => {
    const user = await createUser(db);
    const route = await createRoute(db, { userId: user.id });
    await db.update(routes).set({ deletedAt: new Date() }).where(eq(routes.id, route.id));

    const [stored] = await db.select().from(routes).where(eq(routes.id, route.id));

    expect(stored.deletedAt).toBeInstanceOf(Date);
  });

  it('combines with the caller’s own filters', async () => {
    const mine = await createUser(db);
    const theirs = await createUser(db);
    const wanted = await createRoute(db, { userId: mine.id });
    await createRoute(db, { userId: theirs.id });
    const removed = await createRoute(db, { userId: mine.id });
    await db.update(routes).set({ deletedAt: new Date() }).where(eq(routes.id, removed.id));

    const visible = await db
      .select()
      .from(routes)
      .where(withoutDeleted(routes, eq(routes.userId, mine.id)));

    expect(visible.map((route) => route.id)).toEqual([wanted.id]);
  });
});
