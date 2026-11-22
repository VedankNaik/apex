import type { QueryClient } from '@tanstack/react-query';
import { api } from './api';
import { contributorRoutesKey } from './contributor-routes';
import { outboxSyncer } from './outbox';
import { outboxCollection } from './outbox-store';
import {
  pendingUploadFormValues,
  pendingUploadHandler,
  type PendingUpload,
  type PublishResult,
} from './pending-uploads';
import { upsertRoutes } from './routes-collection';
import { routesCollection } from './routes-store';
import { uploadRouteFormData } from './upload-route';

/** Sends one Pending upload. Its id rides along as the client id, so a resend can't duplicate it. */
async function publishPendingUpload(upload: PendingUpload): Promise<PublishResult> {
  let response;
  try {
    response = await api.routes.create({
      body: uploadRouteFormData(pendingUploadFormValues(upload)),
    });
  } catch {
    return { kind: 'unreachable' };
  }
  return response.status === 201
    ? { kind: 'published', route: response.body.data }
    : { kind: 'refused', status: response.status, body: response.body };
}

let sync: (() => Promise<void>) | null = null;

/**
 * Sends what is waiting in the Outbox, if there is a connection. Safe to call as often as
 * you like. Asks the browser rather than TanStack Query: on the `online` event this
 * listener can run before Query has heard of it.
 */
export async function syncOutbox(): Promise<void> {
  if (sync && navigator.onLine) await sync();
}

/**
 * Sends the Outbox now, and again whenever the browser reports it is back
 * online. Not the Background Sync API: it isn't in every browser, and the
 * Outbox has to send wherever the app opens.
 */
export function startOutboxSync(queryClient: QueryClient): void {
  sync = outboxSyncer(outboxCollection, {
    'pending-upload': pendingUploadHandler(publishPendingUpload, async (route) => {
      void upsertRoutes(routesCollection, [route]);
      await queryClient.invalidateQueries({ queryKey: contributorRoutesKey(route.contributor.id) });
    }),
  });

  window.addEventListener('online', () => void syncOutbox());
  void syncOutbox();
}
