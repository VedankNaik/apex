import { useState, type FormEvent } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';
import { MAX_TRIP_NAME_LENGTH } from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { requireSignIn } from '@/lib/auth';
import { useOnline } from '@/lib/use-online';
import { tripErrorMessage, useCreateTrip, useTrips } from '@/lib/use-trips';

export const Route = createFileRoute('/trips/')({
  beforeLoad: ({ context, location }) => requireSignIn(context.queryClient, location.href),
  component: TripsPage,
});

const dayCountLabel = (days: number) => (days === 1 ? '1 day' : `${days} days`);
const routeCountLabel = (routes: number) => (routes === 1 ? '1 route' : `${routes} routes`);

function TripsPage() {
  const trips = useTrips();

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
        <h1 className="text-2xl font-semibold">Trips</h1>
        <NewTripForm />

        {trips.isPending && <p className="text-sm text-muted-foreground">Loading your trips…</p>}
        {trips.isError && (
          <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
            <p>Could not load your trips.</p>
            <Button variant="outline" size="sm" onClick={() => void trips.refetch()}>
              Try again
            </Button>
          </div>
        )}
        {trips.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No trips yet. Start one above, then add routes to it from their pages.
          </p>
        )}
        {trips.data && trips.data.length > 0 && (
          <ul aria-label="Your trips" className="flex flex-col gap-3">
            {trips.data.map((trip) => (
              <li key={trip.id}>
                <Link
                  to="/trips/$id"
                  params={{ id: trip.id }}
                  className="flex flex-col gap-1 rounded-xl border p-4 transition-colors hover:bg-muted"
                >
                  <span className="font-medium">{trip.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {dayCountLabel(trip.dayCount)} · {routeCountLabel(trip.routeCount)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}

/** Starts a Trip and opens it. */
function NewTripForm() {
  const [name, setName] = useState('');
  const create = useCreateTrip();
  const online = useOnline();
  const navigate = useNavigate();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(name.trim(), {
      onSuccess: (trip) => void navigate({ to: '/trips/$id', params: { id: trip.id } }),
    });
  };

  return (
    <form className="flex flex-col gap-1.5" onSubmit={submit}>
      <Label htmlFor="new-trip-name">New trip</Label>
      <div className="flex gap-2">
        <Input
          id="new-trip-name"
          value={name}
          placeholder="Konkan long weekend"
          maxLength={MAX_TRIP_NAME_LENGTH}
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" disabled={!online || !name.trim() || create.isPending}>
          <PlusIcon />
          Start trip
        </Button>
      </div>
      {!online && (
        <p className="text-sm text-muted-foreground">
          You're offline. Starting a trip needs a connection.
        </p>
      )}
      {create.isError && (
        <p role="alert" className="text-sm text-destructive">
          {tripErrorMessage(create.error)}
        </p>
      )}
    </form>
  );
}
