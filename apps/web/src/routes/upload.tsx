import { useState, type ReactNode } from 'react';
import { useForm } from '@tanstack/react-form';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import {
  MAX_ROUTE_DESCRIPTION_LENGTH,
  MAX_ROUTE_NAME_LENGTH,
  untaggedCategories,
  type TagCategory,
} from '@apex/contracts';
import { TagPicker } from '@/components/TagPicker';
import { drawRouteSource } from '@/components/upload/draw-route-source';
import { googleMapsLinkSource } from '@/components/upload/google-maps-link-source';
import { gpxFileSource } from '@/components/upload/gpx-file-source';
import type { PickedRoute, RouteSource } from '@/components/upload/route-source';
import { SourceSwitch } from '@/components/upload/source-switch';
import { RoutePreviewMap } from '@/components/map/RoutePreviewMap';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { requireSignIn } from '@/lib/auth';
import { useTagCategories } from '@/lib/use-tag-categories';
import { useUploadRoute } from '@/lib/use-upload-route';

export const Route = createFileRoute('/upload')({
  beforeLoad: ({ context, location }) => requireSignIn(context.queryClient, location.href),
  component: UploadPage,
});

/** Where a route can come from. Each source feeds the shared preview and form below. */
const ROUTE_SOURCES: RouteSource[] = [gpxFileSource, googleMapsLinkSource, drawRouteSource];

function UploadPage() {
  const categories = useTagCategories();

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Upload a route</h1>
          <p className="text-sm text-muted-foreground">
            Share a ride you love: pick its GPX recording, paste a Google Maps link or draw it on
            the map, then tell riders what it's like.
          </p>
        </header>

        {categories.data ? (
          <UploadForm categories={categories.data} />
        ) : categories.isError ? (
          <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
            <p>Could not load the tags to describe your route with.</p>
            <Button variant="outline" size="sm" onClick={() => void categories.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Loading…</p>
        )}
      </div>
    </main>
  );
}

function UploadForm({ categories }: { categories: TagCategory[] }) {
  const upload = useUploadRoute();
  const navigate = useNavigate();
  const [source, setSource] = useState(ROUTE_SOURCES[0]);

  const form = useForm({
    defaultValues: {
      route: null as PickedRoute | null,
      name: '',
      description: '',
      tags: [] as string[],
    },
    onSubmit: ({ value }) => {
      // Validation has already ruled out a missing or unreadable route.
      if (!value.route) return;
      upload.mutate(
        {
          gpx: value.route.file,
          name: value.name.trim(),
          description: value.description.trim(),
          tags: value.tags,
        },
        { onSuccess: (route) => void navigate({ to: '/routes/$id', params: { id: route.id } }) },
      );
    },
  });

  // A route from the old source mustn't linger under the new one.
  const switchSource = (next: RouteSource) => {
    // The active source keeps its input, so clearing the route here would desync them.
    if (next.id === source.id) return;
    setSource(next);
    form.setFieldValue('route', null);
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field
        name="route"
        validators={{
          onChange: ({ value }) =>
            !value ? source.prompt : value.preview.ok ? undefined : value.preview.error,
        }}
      >
        {(field) => {
          const error = field.state.meta.errors[0];
          const preview = field.state.value?.preview;
          return (
            <div className="flex flex-col gap-3">
              <SourceSwitch sources={ROUTE_SOURCES} active={source} onChange={switchSource} />
              <source.Component
                key={source.id}
                id={field.name}
                invalid={!!error}
                describedBy={error ? `${field.name}-error` : undefined}
                onChange={field.handleChange}
              />
              {error && <FieldError id={`${field.name}-error`}>{error}</FieldError>}
              {preview?.ok && !source.showsOwnMap && (
                <RoutePreviewMap
                  geometry={preview.geometry}
                  className="h-64 rounded-xl border md:h-80"
                />
              )}
            </div>
          );
        }}
      </form.Field>

      <form.Field
        name="name"
        validators={{
          onChange: ({ value }) =>
            value.trim() === ''
              ? 'Give your route a name.'
              : value.trim().length > MAX_ROUTE_NAME_LENGTH
                ? `Keep the name to ${MAX_ROUTE_NAME_LENGTH} characters.`
                : undefined,
        }}
      >
        {(field) => {
          const error = field.state.meta.isTouched ? field.state.meta.errors[0] : undefined;
          return (
            <div className="flex flex-col gap-2">
              <Label htmlFor={field.name}>Name</Label>
              <Input
                id={field.name}
                placeholder="Amboli Ghat"
                value={field.state.value}
                aria-invalid={!!error}
                aria-describedby={error ? `${field.name}-error` : undefined}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
              />
              {error && <FieldError id={`${field.name}-error`}>{error}</FieldError>}
            </div>
          );
        }}
      </form.Field>

      <form.Field
        name="description"
        validators={{
          onChange: ({ value }) =>
            value.trim().length > MAX_ROUTE_DESCRIPTION_LENGTH
              ? `Keep the description to ${MAX_ROUTE_DESCRIPTION_LENGTH} characters.`
              : undefined,
        }}
      >
        {(field) => {
          const error = field.state.meta.errors[0];
          return (
            <div className="flex flex-col gap-2">
              <Label htmlFor={field.name}>
                Description <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id={field.name}
                rows={4}
                placeholder="Where it goes, what makes it worth riding, when to go."
                value={field.state.value}
                aria-invalid={!!error}
                aria-describedby={error ? `${field.name}-error` : undefined}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
              />
              {error && <FieldError id={`${field.name}-error`}>{error}</FieldError>}
            </div>
          );
        }}
      </form.Field>

      <form.Field
        name="tags"
        validators={{
          onChange: ({ value }) => {
            const untagged = untaggedCategories(categories, value);
            return untagged.length > 0
              ? `Pick at least one tag for ${untagged.map((category) => category.name).join(', ')}.`
              : undefined;
          },
        }}
      >
        {(field) => (
          // Flagging every category from the first pick would nag; wait for a submit.
          <form.Subscribe selector={(state) => state.submissionAttempts > 0}>
            {(attempted) => {
              const error = attempted ? field.state.meta.errors[0] : undefined;
              return (
                <fieldset className="flex flex-col gap-3">
                  <legend className="mb-3 text-sm font-medium">Tags</legend>
                  <TagPicker
                    categories={categories}
                    selected={field.state.value}
                    onChange={field.handleChange}
                    flagged={
                      attempted
                        ? untaggedCategories(categories, field.state.value).map((c) => c.slug)
                        : []
                    }
                  />
                  {error && <FieldError>{error}</FieldError>}
                </fieldset>
              );
            }}
          </form.Subscribe>
        )}
      </form.Field>

      {upload.isError && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {upload.error.message}
        </p>
      )}

      <Button type="submit" className="self-start" disabled={upload.isPending}>
        {upload.isPending ? 'Uploading…' : 'Upload route'}
      </Button>
    </form>
  );
}

function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="text-sm text-destructive">
      {children}
    </p>
  );
}
