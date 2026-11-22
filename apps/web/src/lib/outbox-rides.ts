import type { Ride, RideInput, RideReportInput, Route } from '@apex/contracts';
import type { OutboxCollection, OutboxHandler, OutboxItemBase, SendResult } from './outbox';
import { rideReportErrorMessage } from './ride-reports';
import { rideErrorMessage } from './rides';

/**
 * A Ride a Member logged with no connection. Its id is the Ride's own id once
 * logged: the API keeps the id it is sent, so a resend returns the same Ride.
 */
export interface OutboxRide extends OutboxItemBase<'ride'> {
  routeId: string;
  /** For the Outbox list, which has no route to look it up from. */
  routeName: string;
  /** `YYYY-MM-DD`. */
  rideDate: string;
}

/**
 * A Ride report waiting to be sent. Saving one is idempotent by its Ride, which
 * holds at most one report, so a resend replaces it with the same text.
 */
export interface OutboxRideReport extends OutboxItemBase<'ride-report'> {
  /** The Ride it is on: logged already, or waiting in the Outbox under this id. */
  rideId: string;
  routeName: string;
  /** The Ride's date, `YYYY-MM-DD`, for the Outbox list. */
  rideDate: string;
  text: string;
}

/** Puts a Ride in the Outbox, and its report after it when there is one. Settles once stored. */
export async function queueRide(
  outbox: OutboxCollection,
  values: { route: Pick<Route, 'id' | 'name'>; rideDate: string; report: string },
  options: { id?: string; now?: number } = {},
): Promise<void> {
  const now = options.now ?? Date.now();
  const ride: OutboxRide = {
    id: options.id ?? crypto.randomUUID(),
    kind: 'ride',
    routeId: values.route.id,
    routeName: values.route.name,
    rideDate: values.rideDate,
    createdAt: now,
    status: 'waiting',
    error: null,
  };
  await outbox.insert(ride).isPersisted.promise;

  const text = values.report.trim();
  if (!text) return;
  await queueRideReport(
    outbox,
    { rideId: ride.id, routeName: ride.routeName, rideDate: ride.rideDate, text },
    { after: ride.id, now },
  );
}

/**
 * Puts a Ride report in the Outbox, replacing one already waiting on the same
 * Ride. `after` names the Ride's own Outbox item when the Ride is waiting too.
 */
export async function queueRideReport(
  outbox: OutboxCollection,
  values: Pick<OutboxRideReport, 'rideId' | 'routeName' | 'rideDate' | 'text'>,
  options: { after?: string; now?: number } = {},
): Promise<void> {
  const text = values.text.trim();
  const waiting = outbox.toArray.find(
    (item) => item.kind === 'ride-report' && item.rideId === values.rideId,
  );
  if (waiting) {
    await outbox.update(waiting.id, (draft) => {
      // Written now, so it outranks what it replaces when the API compares them.
      Object.assign(draft, {
        text,
        createdAt: options.now ?? Date.now(),
        status: 'waiting',
        error: null,
      });
    }).isPersisted.promise;
    return;
  }

  const report: OutboxRideReport = {
    id: crypto.randomUUID(),
    kind: 'ride-report',
    ...values,
    text,
    ...(options.after && { after: options.after }),
    createdAt: options.now ?? Date.now(),
    status: 'waiting',
    error: null,
  };
  await outbox.insert(report).isPersisted.promise;
}

/** The request that logs a waiting Ride, under its own id so a resend can't log it twice. */
export function rideLogRequest(ride: OutboxRide): {
  params: { id: string };
  body: RideInput;
} {
  return { params: { id: ride.routeId }, body: { rideDate: ride.rideDate, id: ride.id } };
}

/**
 * The request that saves a waiting Ride report. It says when the report was
 * written, so the API keeps a report the Member wrote after it instead.
 */
export function rideReportSaveRequest(report: OutboxRideReport): {
  params: { id: string };
  body: RideReportInput;
} {
  return {
    params: { id: report.rideId },
    body: { text: report.text, writtenAt: new Date(report.createdAt).toISOString() },
  };
}

/** What came of sending a Ride or a Ride report: the API answers both with the Ride. */
export type RideSendResult = { kind: 'saved'; ride: Ride } | Exclude<SendResult, { kind: 'sent' }>;

/** Sends Rides from the Outbox through `log`, then hands each saved Ride to `onSaved`. */
export function rideHandler(
  log: (ride: OutboxRide) => Promise<RideSendResult>,
  onSaved: (ride: Ride) => void | Promise<void>,
): OutboxHandler<OutboxRide> {
  return savedHandler(log, onSaved, rideErrorMessage);
}

/** Sends Ride reports from the Outbox through `save`, then hands each Ride to `onSaved`. */
export function rideReportHandler(
  save: (report: OutboxRideReport) => Promise<RideSendResult>,
  onSaved: (ride: Ride) => void | Promise<void>,
): OutboxHandler<OutboxRideReport> {
  return savedHandler(save, onSaved, rideReportErrorMessage);
}

function savedHandler<TItem extends OutboxRide | OutboxRideReport>(
  send: (item: TItem) => Promise<RideSendResult>,
  onSaved: (ride: Ride) => void | Promise<void>,
  refusalMessage: (status: number) => string,
): OutboxHandler<TItem> {
  return {
    async send(item) {
      const result = await send(item);
      if (result.kind !== 'saved') return result;
      return { kind: 'sent', followUp: () => onSaved(result.ride) };
    },
    refusalMessage,
  };
}
