import type { Collection, IndexedDBInstance } from '@tanstack/react-db';
import { createStoredCollection, openStoredCollection } from './app-database';
import type { OutboxRide, OutboxRideReport } from './outbox-rides';
import type { PendingUpload } from './pending-uploads';

/**
 * Where an Outbox item stands: `waiting` for a connection, `needs-sign-in` when
 * the session ended before it could be sent, or `rejected` by the API — which
 * stays put, with its reason, until it is edited or discarded.
 */
export type OutboxStatus = 'waiting' | 'needs-sign-in' | 'rejected';

/**
 * What every Outbox item has. Its `id` is also the client id the API dedupes
 * by, so sending an item twice makes one record.
 */
export interface OutboxItemBase<TKind extends string> {
  id: string;
  kind: TKind;
  /** When it was put in the Outbox (ms since the epoch); the Outbox sends oldest first. */
  createdAt: number;
  status: OutboxStatus;
  /** Why it is `rejected` or `needs-sign-in`, in words to show the Member. */
  error: string | null;
  /**
   * The id of the Outbox item this one needs sent first, such as a Ride
   * report's Ride. It waits while that item is in the Outbox, and goes with it
   * when that item is discarded.
   */
  after?: string;
}

/** Everything a Member did offline that is waiting to be sent (GLOSSARY.md). One member per kind. */
export type OutboxItem = PendingUpload | OutboxRide | OutboxRideReport;
export type OutboxKind = OutboxItem['kind'];

/** The Outbox, keyed by item id (ADR-0006). */
export type OutboxCollection = Collection<OutboxItem, string>;

/** Held in memory only, or stored in `db` so it outlives a reload. */
export function createOutboxCollection(db?: IndexedDBInstance): OutboxCollection {
  return createStoredCollection<OutboxItem>('outbox', (item) => item.id, db);
}

/** The Outbox stored in IndexedDB, loaded and ready to read. */
export async function openOutboxCollection(
  options: { idbFactory?: IDBFactory } = {},
): Promise<OutboxCollection> {
  return openStoredCollection(createOutboxCollection, options.idbFactory, moveQueuedUploads);
}

/**
 * Before the Outbox, Pending uploads had a store of their own. Moves any still
 * there into the stored Outbox, so a route queued before the update still
 * publishes. Each is deleted from the old store only once the Outbox holds it.
 */
async function moveQueuedUploads(outbox: OutboxCollection, db: IndexedDBInstance) {
  const legacy = createStoredCollection<Omit<PendingUpload, 'kind'>>(
    'pending-uploads',
    (upload) => upload.id,
    db,
  );
  try {
    await legacy.preload();
    for (const upload of legacy.toArray) {
      if (!outbox.has(upload.id)) {
        // Rows read back carry the collection's own `$`-prefixed fields; only the upload moves.
        const fields = Object.fromEntries(
          Object.entries(upload).filter(([key]) => !key.startsWith('$')),
        ) as Omit<PendingUpload, 'kind'>;
        await outbox.insert({ ...fields, kind: 'pending-upload' }).isPersisted.promise;
      }
      await legacy.delete(upload.id).isPersisted.promise;
    }
  } finally {
    await legacy.cleanup();
  }
}

/** Throws an Outbox item away, with the items waiting on it, which can never be sent without it. */
export async function discardOutboxItem(collection: OutboxCollection, id: string): Promise<void> {
  const dependents = collection.toArray.filter((item) => item.after === id);
  for (const dependent of dependents) await discardOutboxItem(collection, dependent.id);
  await collection.delete(id).isPersisted.promise;
}

/** What came of sending one Outbox item. */
export type SendResult =
  /** Saved by the API. `followUp` runs once the item has left the Outbox. */
  | { kind: 'sent'; followUp?: () => void | Promise<void> }
  /** The API answered, and turned the item away. */
  | { kind: 'refused'; status: number; body: unknown }
  /** No answer: offline, or the connection dropped. The API may or may not have saved it. */
  | { kind: 'unreachable' };

/** How the Outbox sends one kind of item. */
export interface OutboxHandler<TItem extends OutboxItem> {
  /** Sends the item, keyed so a resend can't duplicate it. */
  send(item: TItem): Promise<SendResult>;
  /** Why the API turned the item away, in words to show the Member. */
  refusalMessage(status: number, body: unknown): string;
}

/** One handler for every kind of Outbox item. */
export type OutboxHandlers = {
  [K in OutboxKind]: OutboxHandler<Extract<OutboxItem, { kind: K }>>;
};

/**
 * A function that sends the Outbox, one item at a time and oldest first, each
 * through the handler for its kind. An item is held back while the item it
 * comes `after` is still in the Outbox, so a Ride report never goes before its
 * Ride. A dropped connection or a server error stops it, to be tried again on
 * the next call; a sign-in the API asked for stops it with every item marked;
 * and an item the API rejects is marked and passed over. Overlapping calls
 * share one run, so an item is never in flight twice.
 */
export function outboxSyncer(
  collection: OutboxCollection,
  handlers: OutboxHandlers,
): () => Promise<void> {
  let running: Promise<void> | null = null;
  const handlerFor = (item: OutboxItem) => handlers[item.kind] as OutboxHandler<OutboxItem>;

  /** The oldest item not yet tried in this run that can be sent now. */
  function next(tried: Set<string>): OutboxItem | undefined {
    return collection.toArray
      .filter(
        (item) =>
          item.status !== 'rejected' &&
          !tried.has(item.id) &&
          !(item.after && collection.has(item.after)),
      )
      .sort((a, b) => a.createdAt - b.createdAt)[0];
  }

  async function run() {
    const tried = new Set<string>();
    // Picked afresh after each send, so an item held behind one just sent goes next.
    for (let item = next(tried); item; item = next(tried)) {
      tried.add(item.id);
      const result = await handlerFor(item).send(item);

      if (result.kind === 'sent') {
        // Not discarded: what waits on this item can be sent now.
        await collection.delete(item.id).isPersisted.promise;
        await result.followUp?.();
      } else if (result.kind === 'unreachable') {
        return;
      } else if (result.status === 401) {
        for (const waiting of collection.toArray) {
          if (waiting.status === 'rejected') continue;
          const error = handlerFor(waiting).refusalMessage(401, result.body);
          await setStatus(waiting.id, 'needs-sign-in', error);
        }
        return;
      } else if (result.status >= 500 || result.status === 408 || result.status === 429) {
        // The API's trouble or a rate limit, not this item's: try again later.
        return;
      } else {
        const error = handlerFor(item).refusalMessage(result.status, result.body);
        await setStatus(item.id, 'rejected', error);
      }
    }
  }

  async function setStatus(id: string, status: OutboxStatus, error: string) {
    await collection.update(id, (draft) => {
      draft.status = status;
      draft.error = error;
    }).isPersisted.promise;
  }

  return () => (running ??= run().finally(() => (running = null)));
}

/** What one item of each kind is called in the Outbox indicator: singular, plural. */
const KIND_NOUNS: Record<OutboxKind, [string, string]> = {
  'pending-upload': ['route', 'routes'],
  ride: ['ride', 'rides'],
  'ride-report': ['ride report', 'ride reports'],
};

/** "2 routes waiting" when every item is one kind, "3 waiting" across kinds. */
export function outboxLabel(items: OutboxItem[]): string {
  const kinds = new Set(items.map((item) => item.kind));
  if (kinds.size !== 1) return `${items.length} waiting`;
  const [one, many] = KIND_NOUNS[items[0].kind];
  return `${items.length} ${items.length === 1 ? one : many} waiting`;
}
