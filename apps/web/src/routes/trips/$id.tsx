import { useState, type FormEvent, type ReactNode } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  CornerLeftUpIcon,
  PencilIcon,
  ScissorsIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { MAX_TRIP_NAME_LENGTH, type Trip, type TripEntry } from '@apex/contracts';
import { NavigationActions } from '@/components/NavigationActions';
import { NotFound } from '@/components/NotFound';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api';
import { requireSignIn } from '@/lib/auth';
import {
  dayTotals,
  joinWithPreviousDay,
  moveDay,
  moveEntry,
  removeEntry,
  splitDayBefore,
  type TripDays,
} from '@/lib/trip-days';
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
  const save = useSaveTripDays(trip.id);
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
          trip.days.map((entries, day) => (
            <TripDay
              key={day}
              days={trip.days}
              day={day}
              entries={entries}
              editable={editable}
              onChange={change}
            />
          ))
        )}
      </div>
    </main>
  );
}

function TripDay({
  days,
  day,
  entries,
  editable,
  onChange,
}: {
  days: TripDays;
  day: number;
  entries: TripEntry[];
  editable: boolean;
  onChange: (days: TripDays) => void;
}) {
  const totals = dayTotals(entries);
  const label = `Day ${day + 1}`;

  return (
    <section aria-label={label} className="flex flex-col gap-3 rounded-xl border p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col">
          <h2 className="text-lg font-semibold">{label}</h2>
          <p className="text-sm text-muted-foreground">
            {totals.distanceKm.toFixed(1)} km · {totals.elevationGainM} m climb
            {totals.removedCount > 0 &&
              ` · ${totals.removedCount === 1 ? '1 route' : `${totals.removedCount} routes`} removed`}
          </p>
        </div>
        <div className="flex gap-1">
          <IconButton
            label={`Move day ${day + 1} earlier`}
            disabled={!editable || day === 0}
            onClick={() => onChange(moveDay(days, day, -1))}
          >
            <ArrowUpIcon />
          </IconButton>
          <IconButton
            label={`Move day ${day + 1} later`}
            disabled={!editable || day === days.length - 1}
            onClick={() => onChange(moveDay(days, day, 1))}
          >
            <ArrowDownIcon />
          </IconButton>
          {day > 0 && (
            <IconButton
              label={`Join day ${day + 1} onto day ${day}`}
              disabled={!editable}
              onClick={() => onChange(joinWithPreviousDay(days, day))}
            >
              <CornerLeftUpIcon />
            </IconButton>
          )}
        </div>
      </header>

      <ol className="flex flex-col gap-3">
        {entries.map((entry, index) => {
          const name = entry.route?.name ?? 'Route removed';
          return (
            <li key={`${entry.routeId}-${index}`} className="flex flex-col gap-2 border-t pt-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col">
                  {entry.route ? (
                    <Link
                      to="/routes/$id"
                      params={{ id: entry.route.id }}
                      className="font-medium hover:underline"
                    >
                      {entry.route.name}
                    </Link>
                  ) : (
                    <span className="font-medium text-muted-foreground">
                      Route removed by its contributor
                    </span>
                  )}
                  {entry.route && (
                    <span className="text-sm text-muted-foreground">
                      {entry.route.distanceKm.toFixed(1)} km · {entry.route.elevationGainM} m climb
                    </span>
                  )}
                </div>
                <div className="flex gap-1">
                  <IconButton
                    label={`Move ${name} up`}
                    disabled={!editable || index === 0}
                    onClick={() => onChange(moveEntry(days, day, index, -1))}
                  >
                    <ArrowUpIcon />
                  </IconButton>
                  <IconButton
                    label={`Move ${name} down`}
                    disabled={!editable || index === entries.length - 1}
                    onClick={() => onChange(moveEntry(days, day, index, 1))}
                  >
                    <ArrowDownIcon />
                  </IconButton>
                  {index > 0 && (
                    <IconButton
                      label={`Start a new day at ${name}`}
                      disabled={!editable}
                      onClick={() => onChange(splitDayBefore(days, day, index))}
                    >
                      <ScissorsIcon />
                    </IconButton>
                  )}
                  <IconButton
                    label={`Remove ${name} from the trip`}
                    disabled={!editable}
                    onClick={() => onChange(removeEntry(days, day, index))}
                  >
                    <XIcon />
                  </IconButton>
                </div>
              </div>
              {entry.route && <NavigationActions route={entry.route} />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </Button>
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
