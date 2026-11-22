import type { Route } from '@apex/contracts';
import type { OutboxCollection, OutboxHandler, OutboxItemBase, SendResult } from './outbox';
import { uploadErrorMessage, type UploadRouteValues } from './upload-route';

/**
 * A route a Member filled in with no connection, kept in the Outbox until it
 * is published. The GPX is kept as text, which every browser can store.
 */
export interface PendingUpload extends OutboxItemBase<'pending-upload'> {
  name: string;
  description: string;
  /** `category-slug/value-slug` refs. */
  tags: string[];
  gpx: string;
  fileName: string;
  /** Set when it is a Recording: the day it was ridden, `YYYY-MM-DD`. Absent on uploads queued before Rides. */
  rideDate?: string;
}

/** The editable part of a Pending upload. */
export type PendingUploadFields = Pick<PendingUpload, 'name' | 'description' | 'tags'>;

/** Keeps a filled-in form in the Outbox. Settles once it is stored. */
export async function queueUpload(
  outbox: OutboxCollection,
  values: UploadRouteValues,
  options: { id?: string; now?: number } = {},
): Promise<void> {
  const upload: PendingUpload = {
    id: options.id ?? crypto.randomUUID(),
    kind: 'pending-upload',
    name: values.name,
    description: values.description,
    tags: values.tags,
    gpx: await values.gpx.text(),
    fileName: values.gpx.name,
    ...(values.rideDate && { rideDate: values.rideDate }),
    createdAt: options.now ?? Date.now(),
    status: 'waiting',
    error: null,
  };
  await outbox.insert(upload).isPersisted.promise;
}

/** Changes what a Pending upload will publish, and puts it back in line to be sent. */
export async function editPendingUpload(
  outbox: OutboxCollection,
  id: string,
  fields: PendingUploadFields,
): Promise<void> {
  await outbox.update(id, (draft) => {
    Object.assign(draft, fields, { status: 'waiting', error: null });
  }).isPersisted.promise;
}

/** The form values to send for a Pending upload, keyed so a retry can't duplicate it. */
export function pendingUploadFormValues(upload: PendingUpload): UploadRouteValues {
  return {
    clientId: upload.id,
    gpx: new File([upload.gpx], upload.fileName, { type: 'application/gpx+xml' }),
    name: upload.name,
    description: upload.description,
    tags: upload.tags,
    rideDate: upload.rideDate,
  };
}

/** What came of publishing one Pending upload. */
export type PublishResult =
  { kind: 'published'; route: Route } | Exclude<SendResult, { kind: 'sent' }>;

/** Sends Pending uploads from the Outbox through `publish`, then hands each new Route to `onPublished`. */
export function pendingUploadHandler(
  publish: (upload: PendingUpload) => Promise<PublishResult>,
  onPublished: (route: Route) => void | Promise<void>,
): OutboxHandler<PendingUpload> {
  return {
    async send(upload) {
      const result = await publish(upload);
      if (result.kind !== 'published') return result;
      return { kind: 'sent', followUp: () => onPublished(result.route) };
    },
    refusalMessage: uploadErrorMessage,
  };
}
