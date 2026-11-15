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
import {
  discardPendingUpload,
  editPendingUpload,
  type PendingUpload,
  type PendingUploadFields,
} from '@/lib/pending-uploads';
import { pendingUploadsCollection } from '@/lib/pending-uploads-store';
import { syncPendingUploads } from '@/lib/sync-pending-uploads';
import { useOnline } from '@/lib/use-online';
import { usePendingUploads } from '@/lib/use-pending-uploads';
import { useTagCategories } from '@/lib/use-tag-categories';

/** The routes saved on this device that are waiting to be published, with what's holding each up. */
export function PendingUploads() {
  const uploads = usePendingUploads();
  const online = useOnline();
  if (uploads.length === 0) return null;

  return (
    <section className="flex flex-col gap-3" aria-label="Routes waiting to publish">
      <h2 className="text-lg font-semibold">Waiting to publish ({uploads.length})</h2>
      <p className="text-sm text-muted-foreground">
        {online
          ? 'These are saved on this device and publish on their own.'
          : "These are saved on this device and publish once you're back online."}
      </p>
      <ul className="flex flex-col gap-3">
        {uploads.map((upload) => (
          <PendingUploadRow key={upload.id} upload={upload} />
        ))}
      </ul>
    </section>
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
              onClick={() => void discardPendingUpload(pendingUploadsCollection, upload.id)}
            >
              Discard
            </Button>
          </div>
        )}
      </div>

      {upload.error && upload.status !== 'waiting' && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {upload.error}
        </p>
      )}

      {upload.status === 'needs-sign-in' && (
        <Button asChild size="sm" className="self-start">
          <a href={signInUrl('/profile')}>Sign in to publish</a>
        </Button>
      )}

      {editing && <EditPendingUpload upload={upload} onDone={() => setEditing(false)} />}
    </li>
  );
}

function statusLabel({ status }: PendingUpload): string {
  if (status === 'rejected') return 'Turned away';
  if (status === 'needs-sign-in') return 'Sign in to publish';
  return 'Waiting for a connection';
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
    await editPendingUpload(pendingUploadsCollection, upload.id, {
      name: fields.name.trim(),
      description: fields.description.trim(),
      tags: fields.tags,
    });
    onDone();
    void syncPendingUploads();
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
