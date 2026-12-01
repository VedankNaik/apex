import { useState, type FormEvent } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeftIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { MAX_TRIP_NAME_LENGTH, type Trip } from '@apex/contracts';
import { TripDayCard } from '@/components/TripDayCard';
import { TripShareSection } from '@/components/TripShareSection';
import { NotFound } from '@/components/NotFound';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api';
import { requireSignIn } from '@/lib/auth';
import type { TripDays } from '@/lib/trip-days';
import { useOnline } from '@/lib/use-online';
import {
  tripErrorMessage,
  useDeleteTrip,
  useRenameTrip,
  useSaveTripDays,
  useTrip,
} from '@/lib/use-trips';

export const Route = createFileRoute('/trips/$id')({
  beforeLoad: ({ context, location }) => requireSignIn(context.queryClient, location.href),
  component: TripPage,
});

function TripPage() {
  const { id } = Route.useParams();
  const trip = useTrip(id);

  if (trip.error instanceof ApiError && [400, 404].includes(trip.error.status)) {
    return (
      <NotFound title="Trip not found" message="It may have been deleted, or the link is wrong." />
    );
  }
  if (trip.data) return <TripPlan trip={trip.data} />;

  return (
    <main className="flex h-full flex-col items-center justify-center gap-3 p-6 text-sm text-muted-foreground">
      {trip.isError ? (
        <>
          <p>Could not load this trip.</p>
          <Button variant="outline" size="sm" onClick={() => void trip.refetch()}>
            Try again
          </Button>
        </>
      ) : (
        <p>Loading trip…</p>
      )}
    </main>
  );
}

/**
 * A Trip's days, each with its totals and routes. Every change saves at once,
 * replacing the days in full; offline, nothing can be changed.
 */
function TripPlan({ trip }: { trip: Trip }) {
  const online = useOnline();
  const save = useSaveTripDays(trip);
  const editable = online && !save.isPending;
  const change = (days: TripDays) => save.mutate(days);

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
        <TripHeader trip={trip} online={online} />

        {!online && (
          <p role="status" className="rounded-lg bg-muted p-3 text-sm">
            You're offline. You can read this trip, but changing it needs a connection.
          </p>
        )}
        {save.isError && (
          <p role="alert" className="text-sm text-destructive">
            {tripErrorMessage(save.error)}
          </p>
        )}

        {trip.days.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No routes yet. Open a route and use "Add to trip" to plan it here.
          </p>
        ) : (
          trip.days.map((_, day) => (
            <TripDayCard
              key={day}
              days={trip.days}
              day={day}
              editable={editable}
              onChange={change}
            />
          ))
        )}
      </div>
    </main>
  );
}

/** The Trip's name, with renaming and deleting. */
function TripHeader({ trip, online }: { trip: Trip; online: boolean }) {
  const [renaming, setRenaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const rename = useRenameTrip(trip.id);
  const remove = useDeleteTrip(trip.id);
  const navigate = useNavigate();

  return (
    <header className="flex flex-col gap-3">
      <Button asChild variant="ghost" size="sm" className="-ml-2 self-start">
        <Link to="/trips">
          <ArrowLeftIcon />
          Trips
        </Link>
      </Button>

      {renaming ? (
        <RenameForm
          name={trip.name}
          pending={rename.isPending}
          disabled={!online}
          onCancel={() => setRenaming(false)}
          onSave={(name) => rename.mutate(name, { onSuccess: () => setRenaming(false) })}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold">{trip.name}</h1>
          <Button variant="ghost" size="sm" disabled={!online} onClick={() => setRenaming(true)}>
            <PencilIcon />
            Rename
          </Button>
        </div>
      )}
      {rename.isError && (
        <p role="alert" className="text-sm text-destructive">
          {tripErrorMessage(rename.error)}
        </p>
      )}

      <TripShareSection trip={trip} online={online} />

      {confirmingDelete ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Delete this trip? This can't be undone.</span>
          <Button
            variant="destructive"
            size="sm"
            disabled={!online || remove.isPending}
            onClick={() =>
              remove.mutate(undefined, { onSuccess: () => void navigate({ to: '/trips' }) })
            }
          >
            <Trash2Icon />
            Delete trip
          </Button>
          <Button variant="outline" size="sm" onClick={() => setConfirmingDelete(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="self-start text-destructive"
          disabled={!online}
          onClick={() => setConfirmingDelete(true)}
        >
          <Trash2Icon />
          Delete trip
        </Button>
      )}
      {remove.isError && (
        <p role="alert" className="text-sm text-destructive">
          {tripErrorMessage(remove.error)}
        </p>
      )}
    </header>
  );
}

function RenameForm({
  name: initial,
  pending,
  disabled,
  onSave,
  onCancel,
}: {
  name: string;
  pending: boolean;
  disabled: boolean;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(name.trim());
  };

  return (
    <form className="flex gap-2" onSubmit={submit}>
      <Input
        aria-label="Trip name"
        value={name}
        maxLength={MAX_TRIP_NAME_LENGTH}
        autoFocus
        onChange={(event) => setName(event.target.value)}
      />
      <Button type="submit" disabled={disabled || pending || !name.trim()}>
        Save
      </Button>
      <Button type="button" variant="outline" onClick={onCancel}>
        Cancel
      </Button>
    </form>
  );
}
