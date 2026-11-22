import { useState } from 'react';
import {
  MAX_ROUTE_DESCRIPTION_LENGTH,
  MAX_ROUTE_NAME_LENGTH,
  untaggedCategories,
  type TagCategory,
} from '@apex/contracts';
import { TagPicker } from '@/components/TagPicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { signInUrl } from '@/lib/auth';
import { discardOutboxItem, type OutboxItem } from '@/lib/outbox';
import type { OutboxRide, OutboxRideReport } from '@/lib/outbox-rides';
import { outboxCollection } from '@/lib/outbox-store';
import {
  editPendingUpload,
  type PendingUpload,
  type PendingUploadFields,
} from '@/lib/pending-uploads';
import { formatRideDate } from '@/lib/rides';
import { syncOutbox } from '@/lib/sync-outbox';
import { useOnline } from '@/lib/use-online';
import { useOutbox } from '@/lib/use-outbox';
import { useTagCategories } from '@/lib/use-tag-categories';

/** Everything in the Outbox — Pending uploads, Rides and Ride reports — with what's holding each up. */
export function Outbox() {
  const items = useOutbox();
  const online = useOnline();
  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-3" aria-label="Outbox">
      <h2 className="text-lg font-semibold">Outbox ({items.length})</h2>
      <p className="text-sm text-muted-foreground">
        {online
          ? 'Saved on this device and sent on its own.'
          : "Saved on this device and sent once you're back online."}
      </p>
      <ul className="flex flex-col gap-3">
        {items.map((item) =>
          item.kind === 'pending-upload' ? (
            <PendingUploadRow key={item.id} upload={item} />
          ) : (
            <RideItemRow key={item.id} item={item} />
          ),
        )}
      </ul>
    </section>
  );
}

/** A Ride or Ride report waiting to be sent. Nothing to edit: discard it and log it again. */
function RideItemRow({ item }: { item: OutboxRide | OutboxRideReport }) {
  const date = formatRideDate(item.rideDate);
  const title =
    item.kind === 'ride'
      ? `Ride of ${item.routeName} on ${date}`
      : `Ride report for ${item.routeName} on ${date}`;

  return (
    <li className="flex flex-col gap-2 rounded-xl border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{title}</span>
          {item.kind === 'ride-report' && (
            <span className="line-clamp-2 text-sm whitespace-pre-line">{item.text}</span>
          )}
          <span className="text-xs text-muted-foreground">{statusLabel(item)}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Discard ${title}`}
          onClick={() => void discardOutboxItem(outboxCollection, item.id)}
        >
          Discard
        </Button>
      </div>
      <ItemProblem item={item} />
    </li>
  );
}

/** Why an item is stuck, and the sign-in that frees it when that's what it needs. */
function ItemProblem({ item }: { item: OutboxItem }) {
  return (
    <>
      {item.error && item.status !== 'waiting' && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {item.error}
        </p>
      )}
      {item.status === 'needs-sign-in' && (
        <Button asChild size="sm" className="self-start">
          <a href={signInUrl('/profile')}>{signInLabel(item)}</a>
        </Button>
      )}
    </>
  );
}

function PendingUploadRow({ upload }: { upload: PendingUpload }) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="flex flex-col gap-2 rounded-xl border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{upload.name}</span>
          <span className="text-xs text-muted-foreground">{statusLabel(upload)}</span>
        </div>
        {!editing && (
          <div className="flex shrink-0 gap-1">
            {upload.status === 'rejected' && (
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                Edit
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void discardOutboxItem(outboxCollection, upload.id)}
            >
              Discard
            </Button>
          </div>
        )}
      </div>

      <ItemProblem item={upload} />

      {editing && <EditPendingUpload upload={upload} onDone={() => setEditing(false)} />}
    </li>
  );
}

function statusLabel(item: OutboxItem): string {
  if (item.status === 'rejected') return 'Turned away';
  if (item.status === 'needs-sign-in') return signInLabel(item);
  if (item.after && outboxCollection.has(item.after)) return 'Waiting for its ride';
  return 'Waiting for a connection';
}

function signInLabel(item: OutboxItem): string {
  return item.kind === 'pending-upload' ? 'Sign in to publish' : 'Sign in to send';
}

function EditPendingUpload({ upload, onDone }: { upload: PendingUpload; onDone: () => void }) {
  const categories = useTagCategories().data;
  const [fields, setFields] = useState<PendingUploadFields>({
    name: upload.name,
    description: upload.description,
    tags: upload.tags,
  });
  const problem = fieldsProblem(fields, categories);

  const save = async () => {
    await editPendingUpload(outboxCollection, upload.id, {
      name: fields.name.trim(),
      description: fields.description.trim(),
      tags: fields.tags,
    });
    onDone();
    void syncOutbox();
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!problem) void save();
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={`pending-name-${upload.id}`}>Name</Label>
        <Input
          id={`pending-name-${upload.id}`}
          value={fields.name}
          onChange={(event) => setFields({ ...fields, name: event.target.value })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`pending-description-${upload.id}`}>Description</Label>
        <Textarea
          id={`pending-description-${upload.id}`}
          rows={3}
          value={fields.description}
          onChange={(event) => setFields({ ...fields, description: event.target.value })}
        />
      </div>
      {categories && (
        <TagPicker
          categories={categories}
          selected={fields.tags}
          onChange={(tags) => setFields({ ...fields, tags })}
        />
      )}
      {problem && <p className="text-sm text-destructive">{problem}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={!!problem}>
          Save and try again
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** What stops an edited upload from being saved, or null when it is fit to send. */
function fieldsProblem(fields: PendingUploadFields, categories?: TagCategory[]): string | null {
  const name = fields.name.trim();
  if (name === '') return 'Give your route a name.';
  if (name.length > MAX_ROUTE_NAME_LENGTH) {
    return `Keep the name to ${MAX_ROUTE_NAME_LENGTH} characters.`;
  }
  if (fields.description.trim().length > MAX_ROUTE_DESCRIPTION_LENGTH) {
    return `Keep the description to ${MAX_ROUTE_DESCRIPTION_LENGTH} characters.`;
  }
  const untagged = categories ? untaggedCategories(categories, fields.tags) : [];
  return untagged.length > 0
    ? `Pick at least one tag for ${untagged.map((category) => category.name).join(', ')}.`
    : null;
}
