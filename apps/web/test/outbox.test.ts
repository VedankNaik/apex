import { describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import type { Route } from '@apex/contracts';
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

function setup(publish: (upload: PendingUpload) => Promise<PublishResult>) {
  const collection = createOutboxCollection();
  const onPublished = vi.fn();
  const sync = outboxSyncer(collection, {
    'pending-upload': pendingUploadHandler(publish, onPublished),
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

describe('the Outbox indicator', () => {
  it('counts Pending uploads as routes waiting', async () => {
    const collection = createOutboxCollection();
    await queueUpload(collection, values(), { id: 'a' });

    expect(outboxLabel(collection.toArray)).toBe('1 route waiting');

    await queueUpload(collection, values(), { id: 'b' });

    expect(outboxLabel(collection.toArray)).toBe('2 routes waiting');
  });
});
