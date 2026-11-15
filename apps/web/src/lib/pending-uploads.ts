import type { Collection, IndexedDBInstance } from '@tanstack/react-db';
import type { Route } from '@apex/contracts';
import { createStoredCollection, openStoredCollection } from './app-database';
import { uploadErrorMessage, type UploadRouteValues } from './upload-route';

/**
 * Where a Pending upload stands: `waiting` for a connection, `needs-sign-in` when
 * the session ended before it could be published, or `rejected` by the API —
 * which stays put, with its reason, until it is edited or discarded.
 */
export type PendingUploadStatus = 'waiting' | 'needs-sign-in' | 'rejected';

/**
 * A route a Member filled in with no connection, kept on the device until it is
 * published. Its `id` is also the key the API dedupes the upload by, so sending
 * it twice makes one route. The GPX is kept as text, which every browser can store.
 */
export interface PendingUpload {
  id: string;
  name: string;
  description: string;
  /** `category-slug/value-slug` refs. */
  tags: string[];
  gpx: string;
  fileName: string;
  /** When it was queued (ms since the epoch); the queue publishes oldest first. */
  createdAt: number;
  status: PendingUploadStatus;
  /** Why it is `rejected` or `needs-sign-in`, in words to show the Member. */
  error: string | null;
}

/** Pending uploads, keyed by id (ADR-0006). */
export type PendingUploadsCollection = Collection<PendingUpload, string>;

/** Held in memory only, or stored in `db` so it outlives a reload. */
export function createPendingUploadsCollection(db?: IndexedDBInstance): PendingUploadsCollection {
  return createStoredCollection<PendingUpload>('pending-uploads', (row) => row.id, db);
}

/** The Pending uploads stored in IndexedDB, loaded and ready to read. */
export function openPendingUploadsCollection(
  options: { idbFactory?: IDBFactory } = {},
): Promise<PendingUploadsCollection> {
  return openStoredCollection(createPendingUploadsCollection, options.idbFactory);
}

/** The editable part of a Pending upload. */
export type PendingUploadFields = Pick<PendingUpload, 'name' | 'description' | 'tags'>;

/** Keeps a filled-in form on the device. Settles once it is stored. */
export async function queueUpload(
  collection: PendingUploadsCollection,
  values: UploadRouteValues,
  options: { id?: string; now?: number } = {},
): Promise<void> {
  const upload: PendingUpload = {
    id: options.id ?? crypto.randomUUID(),
    name: values.name,
    description: values.description,
    tags: values.tags,
    gpx: await values.gpx.text(),
    fileName: values.gpx.name,
    createdAt: options.now ?? Date.now(),
    status: 'waiting',
    error: null,
  };
  await collection.insert(upload).isPersisted.promise;
}

/** Changes what a Pending upload will publish, and puts it back in line to be sent. */
export async function editPendingUpload(
  collection: PendingUploadsCollection,
  id: string,
  fields: PendingUploadFields,
): Promise<void> {
  await collection.update(id, (draft) => {
    Object.assign(draft, fields, { status: 'waiting', error: null });
  }).isPersisted.promise;
}

/** Throws a Pending upload away. */
export async function discardPendingUpload(
  collection: PendingUploadsCollection,
  id: string,
): Promise<void> {
  await collection.delete(id).isPersisted.promise;
}

/** The form values to send for a Pending upload, keyed so a retry can't duplicate it. */
export function pendingUploadFormValues(upload: PendingUpload): UploadRouteValues {
  return {
    clientId: upload.id,
    gpx: new File([upload.gpx], upload.fileName, { type: 'application/gpx+xml' }),
    name: upload.name,
    description: upload.description,
    tags: upload.tags,
  };
}

/** What came of sending one Pending upload. */
export type PublishResult =
  | { kind: 'published'; route: Route }
  /** The API answered, and turned the upload away. */
  | { kind: 'refused'; status: number; body: unknown }
  /** No answer: offline, or the connection dropped. The API may or may not have saved it. */
  | { kind: 'unreachable' };

/**
 * A function that publishes the queue, one upload at a time and oldest first. A
 * dropped connection or a server error stops it, to be tried again on the next
 * call; a sign-in the API asked for stops it with every upload marked; and an
 * upload the API rejects is marked and passed over. Overlapping calls share one
 * run, so an upload is never in flight twice.
 */
export function pendingUploadSyncer(
  collection: PendingUploadsCollection,
  publish: (upload: PendingUpload) => Promise<PublishResult>,
  onPublished: (route: Route) => void | Promise<void>,
): () => Promise<void> {
  let running: Promise<void> | null = null;

  async function run() {
    const queue = collection.toArray
      .filter((upload) => upload.status !== 'rejected')
      .sort((a, b) => a.createdAt - b.createdAt);

    for (const upload of queue) {
      const result = await publish(upload);

      if (result.kind === 'published') {
        await discardPendingUpload(collection, upload.id);
        await onPublished(result.route);
      } else if (result.kind === 'unreachable') {
        return;
      } else if (result.status === 401) {
        const error = uploadErrorMessage(401, result.body);
        for (const waiting of queue) {
          if (!collection.has(waiting.id)) continue;
          await setStatus(waiting.id, 'needs-sign-in', error);
        }
        return;
      } else if (result.status >= 500 || result.status === 408 || result.status === 429) {
        // The API's trouble or a rate limit, not this route's: try again later.
        return;
      } else {
        await setStatus(upload.id, 'rejected', uploadErrorMessage(result.status, result.body));
      }
    }
  }

  async function setStatus(id: string, status: PendingUploadStatus, error: string) {
    await collection.update(id, (draft) => {
      draft.status = status;
      draft.error = error;
    }).isPersisted.promise;
  }

  return () => (running ??= run().finally(() => (running = null)));
}
