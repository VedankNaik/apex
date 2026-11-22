import { describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import type { Ride, Route } from '@apex/contracts';
import { createStoredCollection, openStoredCollection } from '@/lib/app-database';
import {
  createOutboxCollection,
  discardOutboxItem,
  openOutboxCollection,
  outboxLabel,
  outboxSyncer,
} from '@/lib/outbox';
import {
  editPendingUpload,
  pendingUploadFormValues,
  pendingUploadHandler,
  queueUpload,
  type PendingUpload,
  type PublishResult,
} from '@/lib/pending-uploads';
import {
  queueRide,
  queueRideReport,
  rideHandler,
  rideLogRequest,
  rideReportHandler,
  rideReportSaveRequest,
  type OutboxRide,
  type OutboxRideReport,
  type RideSendResult,
} from '@/lib/outbox-rides';

const GPX = '<gpx><trk><trkseg><trkpt lat="15" lon="74"/></trkseg></trk></gpx>';
const TAGS = ['road-type/ghat-road', 'surface/good-tarmac'];
const ROUTE = { id: '00000000-0000-4000-8000-000000000001', name: 'Amboli Ghat' } as Route;

const PUBLISHED: PublishResult = { kind: 'published', route: ROUTE };
const OFFLINE: PublishResult = { kind: 'unreachable' };
const refused = (status: number, body: unknown = {}): PublishResult => ({
  kind: 'refused',
  status,
  body,
});

function values(name = 'Amboli Ghat') {
  return {
    gpx: new File([GPX], 'amboli.gpx', { type: 'application/gpx+xml' }),
    name,
    description: 'Mist and hairpins',
    tags: TAGS,
  };
}

/** Rides and Ride reports never come up in the upload tests. */
const NO_RIDES = {
  ride: rideHandler(vi.fn(), vi.fn()),
  'ride-report': rideReportHandler(vi.fn(), vi.fn()),
};

function setup(publish: (upload: PendingUpload) => Promise<PublishResult>) {
  const collection = createOutboxCollection();
  const onPublished = vi.fn();
  const sync = outboxSyncer(collection, {
    'pending-upload': pendingUploadHandler(publish, onPublished),
    ...NO_RIDES,
  });
  return { collection, onPublished, sync };
}

describe('queueing a Pending upload', () => {
  it('keeps the whole form on the device across a reopen', async () => {
    const idbFactory = new IDBFactory();
    const before = await openOutboxCollection({ idbFactory });
    await queueUpload(before, values(), { id: 'upload-1', now: 1000 });

    const after = await openOutboxCollection({ idbFactory });

    expect(after.toArray).toHaveLength(1);
    expect(after.toArray[0]).toMatchObject({
      id: 'upload-1',
      kind: 'pending-upload',
      name: 'Amboli Ghat',
      description: 'Mist and hairpins',
      tags: TAGS,
      gpx: GPX,
      fileName: 'amboli.gpx',
      createdAt: 1000,
      status: 'waiting',
      error: null,
    });
  });

  it('keeps a route queued before the Outbox existed, once and still waiting', async () => {
    const idbFactory = new IDBFactory();
    const beforeOutbox = await openStoredCollection(
      (db) =>
        createStoredCollection<Record<string, unknown> & { id: string }>(
          'pending-uploads',
          (u) => u.id,
          db,
        ),
      idbFactory,
    );
    await beforeOutbox.insert({
      id: 'upload-1',
      name: 'Amboli Ghat',
      description: 'Mist and hairpins',
      tags: TAGS,
      gpx: GPX,
      fileName: 'amboli.gpx',
      createdAt: 1000,
      status: 'waiting',
      error: null,
    }).isPersisted.promise;

    await openOutboxCollection({ idbFactory });
    const outbox = await openOutboxCollection({ idbFactory });

    expect(outbox.toArray).toHaveLength(1);
    expect(outbox.toArray).toMatchObject([
      {
        id: 'upload-1',
        kind: 'pending-upload',
        name: 'Amboli Ghat',
        description: 'Mist and hairpins',
        tags: TAGS,
        gpx: GPX,
        fileName: 'amboli.gpx',
        createdAt: 1000,
        status: 'waiting',
        error: null,
      },
    ]);
  });

  it('turns back into the file and fields the upload form sent, keyed for idempotency', async () => {
    const collection = createOutboxCollection();
    await queueUpload(collection, values(), { id: 'upload-1' });

    const form = pendingUploadFormValues(collection.get('upload-1') as PendingUpload);

    expect(await form.gpx.text()).toBe(GPX);
    expect(form).toMatchObject({
      clientId: 'upload-1',
      name: 'Amboli Ghat',
      description: 'Mist and hairpins',
      tags: TAGS,
    });
    expect(form.gpx.name).toBe('amboli.gpx');
  });
});

describe('syncing the Outbox', () => {
  it('publishes each upload, oldest first, and clears it from the queue', async () => {
    const published: string[] = [];
    const { collection, onPublished, sync } = setup(async (upload) => {
      published.push(upload.id);
      return PUBLISHED;
    });
    await queueUpload(collection, values('Second'), { id: 'b', now: 2 });
    await queueUpload(collection, values('First'), { id: 'a', now: 1 });

    await sync();

    expect(published).toEqual(['a', 'b']);
    expect(collection.toArray).toEqual([]);
    expect(onPublished).toHaveBeenCalledTimes(2);
    expect(onPublished).toHaveBeenCalledWith(ROUTE);
  });

  it('drops a published upload from the Outbox before handing on its route', async () => {
    const collection = createOutboxCollection();
    const stillWaiting: boolean[] = [];
    const sync = outboxSyncer(collection, {
      'pending-upload': pendingUploadHandler(
        async () => PUBLISHED,
        () => void stillWaiting.push(collection.has('a')),
      ),
      ...NO_RIDES,
    });
    await queueUpload(collection, values(), { id: 'a' });

    await sync();

    expect(stillWaiting).toEqual([false]);
  });

  it('keeps everything and stops when the connection is down', async () => {
    const publish = vi.fn(async () => OFFLINE);
    const { collection, sync } = setup(publish);
    await queueUpload(collection, values(), { id: 'a', now: 1 });
    await queueUpload(collection, values(), { id: 'b', now: 2 });

    await sync();

    expect(publish).toHaveBeenCalledTimes(1);
    expect(collection.toArray.map((u) => [u.id, u.status, u.error])).toEqual([
      ['a', 'waiting', null],
      ['b', 'waiting', null],
    ]);
  });

  it.each([408, 429, 502])(
    'keeps an upload the server answered %i to, to try again later',
    async (status) => {
      const { collection, sync } = setup(async () => refused(status));
      await queueUpload(collection, values(), { id: 'a' });

      await sync();

      expect(collection.get('a')).toMatchObject({ status: 'waiting', error: null });
    },
  );

  it('keeps every upload and asks for a sign-in once the session has ended, then publishes after it', async () => {
    let signedIn = false;
    const { collection, sync } = setup(async () => (signedIn ? PUBLISHED : refused(401)));
    await queueUpload(collection, values(), { id: 'a', now: 1 });
    await queueUpload(collection, values(), { id: 'b', now: 2 });

    await sync();

    expect(collection.toArray.map((u) => [u.id, u.status])).toEqual([
      ['a', 'needs-sign-in'],
      ['b', 'needs-sign-in'],
    ]);

    signedIn = true;
    await sync();

    expect(collection.toArray).toEqual([]);
  });

  it('keeps a rejected upload with its reason, and does not send it again', async () => {
    const publish = vi.fn(async () =>
      refused(422, { error: { code: 'UNPROCESSABLE_ENTITY', message: 'no track points' } }),
    );
    const { collection, sync } = setup(publish);
    await queueUpload(collection, values(), { id: 'a' });

    await sync();
    await sync();

    expect(publish).toHaveBeenCalledTimes(1);
    expect(collection.get('a')).toMatchObject({
      status: 'rejected',
      error: "The route couldn't be read from this file: no track points.",
    });
  });

  it('carries on past a rejected upload to the next one', async () => {
    const { collection, sync } = setup(async (upload) =>
      upload.id === 'a' ? refused(400) : PUBLISHED,
    );
    await queueUpload(collection, values(), { id: 'a', now: 1 });
    await queueUpload(collection, values(), { id: 'b', now: 2 });

    await sync();

    expect(collection.toArray.map((u) => [u.id, u.status])).toEqual([['a', 'rejected']]);
  });

  it('sends a rejected upload again once it is edited, with the edit', async () => {
    let attempt = 0;
    const seen: string[] = [];
    const { collection, sync } = setup(async (upload) => {
      seen.push(upload.name);
      return ++attempt === 1 ? refused(400) : PUBLISHED;
    });
    await queueUpload(collection, values('Bad name'), { id: 'a' });
    await sync();

    await editPendingUpload(collection, 'a', { name: 'Good name', description: '', tags: TAGS });
    await sync();

    expect(seen).toEqual(['Bad name', 'Good name']);
    expect(collection.toArray).toEqual([]);
  });

  it('drops a discarded upload for good', async () => {
    const publish = vi.fn(async () => PUBLISHED);
    const { collection, sync } = setup(publish);
    await queueUpload(collection, values(), { id: 'a' });

    await discardOutboxItem(collection, 'a');
    await sync();

    expect(collection.toArray).toEqual([]);
    expect(publish).not.toHaveBeenCalled();
  });

  it('runs one sync at a time, however often it is asked for', async () => {
    const publish = vi.fn(async () => PUBLISHED);
    const { collection, sync } = setup(publish);
    await queueUpload(collection, values(), { id: 'a' });

    await Promise.all([sync(), sync(), sync()]);

    expect(publish).toHaveBeenCalledTimes(1);
  });
});

describe('Rides and Ride reports in the Outbox', () => {
  const AMBOLI = { id: '00000000-0000-4000-8000-000000000001', name: 'Amboli Ghat' };
  const SAVED: RideSendResult = { kind: 'saved', ride: { id: 'ride-1' } as Ride };

  /** A syncer whose API calls are recorded, in order, as `kind:id`. */
  function rideSetup(
    answer: (item: OutboxRide | OutboxRideReport) => RideSendResult = () => SAVED,
  ) {
    const collection = createOutboxCollection();
    const sent: string[] = [];
    const onSaved = vi.fn();
    const send = async (item: OutboxRide | OutboxRideReport) => {
      sent.push(`${item.kind}:${item.kind === 'ride' ? item.id : item.rideId}`);
      return answer(item);
    };
    const sync = outboxSyncer(collection, {
      'pending-upload': pendingUploadHandler(async () => PUBLISHED, vi.fn()),
      ride: rideHandler(send, onSaved),
      'ride-report': rideReportHandler(send, onSaved),
    });
    return { collection, sent, onSaved, sync };
  }

  it('keeps a Ride and its report on the device across a reopen', async () => {
    const idbFactory = new IDBFactory();
    const before = await openOutboxCollection({ idbFactory });
    await queueRide(
      before,
      { route: AMBOLI, rideDate: '2026-11-01', report: '  Landslide at the second hairpin.  ' },
      { id: 'ride-1', now: 1000 },
    );

    const after = await openOutboxCollection({ idbFactory });

    expect(after.get('ride-1')).toMatchObject({
      kind: 'ride',
      routeId: AMBOLI.id,
      routeName: 'Amboli Ghat',
      rideDate: '2026-11-01',
      createdAt: 1000,
      status: 'waiting',
      error: null,
    });
    expect(after.toArray.filter((item) => item.kind === 'ride-report')).toMatchObject([
      {
        rideId: 'ride-1',
        after: 'ride-1',
        routeName: 'Amboli Ghat',
        rideDate: '2026-11-01',
        text: 'Landslide at the second hairpin.',
        status: 'waiting',
      },
    ]);
  });

  it('queues no report when the report is left blank', async () => {
    const collection = createOutboxCollection();

    await queueRide(collection, { route: AMBOLI, rideDate: '2026-11-01', report: '  ' });

    expect(collection.toArray.map((item) => item.kind)).toEqual(['ride']);
  });

  it('sends a Ride under its own id, so a resend logs the same Ride', () => {
    const ride = {
      id: 'ride-1',
      kind: 'ride',
      routeId: AMBOLI.id,
      routeName: 'Amboli Ghat',
      rideDate: '2026-11-01',
      createdAt: 1,
      status: 'waiting',
      error: null,
    } satisfies OutboxRide;

    expect(rideLogRequest(ride)).toEqual({
      params: { id: AMBOLI.id },
      body: { rideDate: '2026-11-01', id: 'ride-1' },
    });
  });

  it('sends a report with when it was written, so it never replaces a newer edit', async () => {
    const collection = createOutboxCollection();
    const report = { rideId: 'ride-9', routeName: 'Amboli Ghat', rideDate: '2026-11-01' };
    await queueRideReport(collection, { ...report, text: 'Fog.' }, { now: 1000 });
    await queueRideReport(
      collection,
      { ...report, text: 'Fog, then sun.' },
      { now: Date.parse('2026-11-01T18:00:00.000Z') },
    );

    expect(rideReportSaveRequest(collection.toArray[0] as OutboxRideReport)).toEqual({
      params: { id: 'ride-9' },
      body: { text: 'Fog, then sun.', writtenAt: '2026-11-01T18:00:00.000Z' },
    });
  });

  it('sends a Ride, then its report, and clears both', async () => {
    const { collection, sent, onSaved, sync } = rideSetup();
    await queueRide(
      collection,
      { route: AMBOLI, rideDate: '2026-11-01', report: 'Wet in the shade.' },
      { id: 'ride-1', now: 1 },
    );

    await sync();

    expect(sent).toEqual(['ride:ride-1', 'ride-report:ride-1']);
    expect(collection.toArray).toEqual([]);
    expect(onSaved).toHaveBeenCalledTimes(2);
  });

  it('sends a report after its Ride even when the report was queued first', async () => {
    const { collection, sent, sync } = rideSetup();
    await queueRide(
      collection,
      { route: AMBOLI, rideDate: '2026-11-01', report: '' },
      {
        id: 'ride-1',
        now: 2,
      },
    );
    await queueRideReport(
      collection,
      { rideId: 'ride-1', routeName: 'Amboli Ghat', rideDate: '2026-11-01', text: 'Fog.' },
      { after: 'ride-1', now: 1 },
    );

    await sync();

    expect(sent).toEqual(['ride:ride-1', 'ride-report:ride-1']);
  });

  it('holds a report while its Ride is still in the Outbox, and sends it once the Ride is', async () => {
    let online = false;
    const { collection, sent, sync } = rideSetup((item) =>
      item.kind === 'ride' && !online ? { kind: 'unreachable' } : SAVED,
    );
    await queueRide(
      collection,
      { route: AMBOLI, rideDate: '2026-11-01', report: 'Fog.' },
      { id: 'ride-1', now: 1 },
    );

    await sync();

    expect(sent).toEqual(['ride:ride-1']);
    expect(collection.toArray).toHaveLength(2);

    online = true;
    await sync();

    expect(sent).toEqual(['ride:ride-1', 'ride:ride-1', 'ride-report:ride-1']);
    expect(collection.toArray).toEqual([]);
  });

  it('holds a report behind its rejected Ride, without sending it or marking it', async () => {
    const { collection, sent, sync } = rideSetup((item) =>
      item.kind === 'ride' ? { kind: 'refused', status: 404, body: {} } : SAVED,
    );
    await queueRide(
      collection,
      { route: AMBOLI, rideDate: '2026-11-01', report: 'Fog.' },
      { id: 'ride-1', now: 1 },
    );

    await sync();
    await sync();

    expect(sent).toEqual(['ride:ride-1']);
    expect(collection.get('ride-1')).toMatchObject({
      status: 'rejected',
      error: 'This route or ride no longer exists.',
    });
    expect(collection.toArray.find((item) => item.kind === 'ride-report')).toMatchObject({
      status: 'waiting',
      error: null,
    });
  });

  it('keeps a rejected report with its reason', async () => {
    const { collection, sync } = rideSetup(() => ({ kind: 'refused', status: 400, body: {} }));
    await queueRideReport(collection, {
      rideId: 'ride-9',
      routeName: 'Amboli Ghat',
      rideDate: '2026-11-01',
      text: 'Fog.',
    });

    await sync();

    expect(collection.toArray).toMatchObject([
      {
        kind: 'ride-report',
        status: 'rejected',
        error: 'Write what the road was like, in 500 characters or fewer.',
      },
    ]);
  });

  it('keeps a Ride and its report and asks for a sign-in once the session has ended', async () => {
    const { collection, sync } = rideSetup(() => ({ kind: 'refused', status: 401, body: {} }));
    await queueRide(
      collection,
      { route: AMBOLI, rideDate: '2026-11-01', report: 'Fog.' },
      { id: 'ride-1', now: 1 },
    );

    await sync();

    expect(collection.toArray.map((item) => [item.kind, item.status])).toEqual(
      expect.arrayContaining([
        ['ride', 'needs-sign-in'],
        ['ride-report', 'needs-sign-in'],
      ]),
    );
  });

  it('discards a Ride together with the report waiting on it', async () => {
    const { collection, sent, sync } = rideSetup();
    await queueRide(
      collection,
      { route: AMBOLI, rideDate: '2026-11-01', report: 'Fog.' },
      { id: 'ride-1', now: 1 },
    );

    await discardOutboxItem(collection, 'ride-1');
    await sync();

    expect(collection.toArray).toEqual([]);
    expect(sent).toEqual([]);
  });

  it('replaces the waiting report on a Ride rather than queueing a second', async () => {
    const collection = createOutboxCollection();
    const report = { rideId: 'ride-9', routeName: 'Amboli Ghat', rideDate: '2026-11-01' };
    await queueRideReport(collection, { ...report, text: 'Fog.' });

    await queueRideReport(collection, { ...report, text: 'Fog, then sun.' });

    expect(collection.toArray).toMatchObject([{ rideId: 'ride-9', text: 'Fog, then sun.' }]);
  });
});

describe('a Pending upload from a Recording', () => {
  it('sends the day it was ridden, so publishing it logs the Ride', async () => {
    const collection = createOutboxCollection();
    await queueUpload(collection, { ...values(), rideDate: '2026-11-01' }, { id: 'upload-1' });

    const form = pendingUploadFormValues(collection.get('upload-1') as PendingUpload);

    expect(form.rideDate).toBe('2026-11-01');
  });
});

describe('the Outbox indicator', () => {
  it('counts Rides and Ride reports by kind, and everything together across kinds', async () => {
    const collection = createOutboxCollection();
    const amboli = { id: '00000000-0000-4000-8000-000000000001', name: 'Amboli Ghat' };
    await queueRide(collection, { route: amboli, rideDate: '2026-11-01', report: '' });

    expect(outboxLabel(collection.toArray)).toBe('1 ride waiting');

    await queueRide(collection, { route: amboli, rideDate: '2026-11-02', report: 'Fog.' });

    expect(outboxLabel(collection.toArray)).toBe('3 waiting');
  });

  it('counts Pending uploads as routes waiting', async () => {
    const collection = createOutboxCollection();
    await queueUpload(collection, values(), { id: 'a' });

    expect(outboxLabel(collection.toArray)).toBe('1 route waiting');

    await queueUpload(collection, values(), { id: 'b' });

    expect(outboxLabel(collection.toArray)).toBe('2 routes waiting');
  });
});
