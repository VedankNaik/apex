import type { QueryClient } from '@tanstack/react-query';
import type { Ride, Route } from '@apex/contracts';
import { api } from './api';
import { contributorRoutesKey } from './contributor-routes';
import { outboxSyncer } from './outbox';
import {
  rideHandler,
  rideLogRequest,
  rideReportHandler,
  rideReportSaveRequest,
  type OutboxRide,
  type OutboxRideReport,
  type RideSendResult,
} from './outbox-rides';
import { outboxCollection } from './outbox-store';
import {
  pendingUploadFormValues,
  pendingUploadHandler,
  type PendingUpload,
  type PublishResult,
} from './pending-uploads';
import { rideReportsKey } from './ride-reports';
import { ridesKey } from './rides';
import { upsertRoutes } from './routes-collection';
import { routeKey } from './routes-query';
import { routesCollection } from './routes-store';
import { uploadRouteFormData } from './upload-route';

/**
 * Makes one API call for an Outbox item: what the API saved, the refusal it
 * answered with, or `unreachable` when no answer came back.
 */
async function sendToApi<TData, TSaved>(
  call: () => Promise<{ status: number; body: unknown }>,
  savedStatus: number,
  saved: (data: TData) => TSaved,
): Promise<TSaved | { kind: 'refused'; status: number; body: unknown } | { kind: 'unreachable' }> {
  let response;
  try {
    response = await call();
  } catch {
    return { kind: 'unreachable' };
  }
  return response.status === savedStatus
    ? saved((response.body as { data: TData }).data)
    : { kind: 'refused', status: response.status, body: response.body };
}

/** Sends one Pending upload. Its id rides along as the client id, so a resend can't duplicate it. */
function publishPendingUpload(upload: PendingUpload): Promise<PublishResult> {
  return sendToApi(
    () => api.routes.create({ body: uploadRouteFormData(pendingUploadFormValues(upload)) }),
    201,
    (route: Route) => ({ kind: 'published', route }),
  );
}

/** Logs one waiting Ride under its own id, so a resend returns the same Ride. */
function logRide(ride: OutboxRide): Promise<RideSendResult> {
  return sendToApi(
    () => api.rides.log(rideLogRequest(ride)),
    201,
    (saved: Ride) => ({
      kind: 'saved',
      ride: saved,
    }),
  );
}

/**
 * Saves one waiting Ride report. Its Ride holds one report, so a resend saves
 * the same one, and a report written since is kept.
 */
function saveRideReport(report: OutboxRideReport): Promise<RideSendResult> {
  return sendToApi(
    () => api.rideReports.save(rideReportSaveRequest(report)),
    200,
    (saved: Ride) => ({ kind: 'saved', ride: saved }),
  );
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
  // The Ride carries its route's new ridden count and latest report date.
  const onRideSaved = async (ride: Ride) => {
    queryClient.setQueryData(routeKey(ride.route.id), ride.route);
    void upsertRoutes(routesCollection, [ride.route]);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ridesKey }),
      queryClient.invalidateQueries({ queryKey: rideReportsKey(ride.route.id) }),
    ]);
  };

  sync = outboxSyncer(outboxCollection, {
    'pending-upload': pendingUploadHandler(publishPendingUpload, async (route) => {
      void upsertRoutes(routesCollection, [route]);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: contributorRoutesKey(route.contributor.id) }),
        // A Recording logs a Ride as it publishes.
        queryClient.invalidateQueries({ queryKey: ridesKey }),
      ]);
    }),
    ride: rideHandler(logRide, onRideSaved),
    'ride-report': rideReportHandler(saveRideReport, onRideSaved),
  });

  window.addEventListener('online', () => void syncOutbox());
  void syncOutbox();
}
