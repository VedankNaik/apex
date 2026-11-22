import { useState } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { CalendarPlusIcon } from 'lucide-react';
import type { TripRoute } from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { signInUrl } from '@/lib/auth';
import { useAuth } from '@/lib/use-auth';
import { useOnline } from '@/lib/use-online';
import { tripErrorMessage, useAddRouteToTrip, useTrips } from '@/lib/use-trips';

/**
 * Adds the route to the end of one of the Member's Trips. An anonymous rider
 * is offered sign-in; offline it's disabled, since Trips need a connection.
 */
export function AddToTripSection({ route }: { route: TripRoute }) {
  const { user, isPending: authPending } = useAuth();
  const location = useLocation();

  if (authPending) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Plan a trip</h2>
      {user ? (
        <AddToTripForm route={route} />
      ) : (
        <Button asChild variant="outline" className="self-start">
          <a href={signInUrl(location.href)}>
            <CalendarPlusIcon />
            Sign in to add this to a trip
          </a>
        </Button>
      )}
    </section>
  );
}

function AddToTripForm({ route }: { route: TripRoute }) {
  const trips = useTrips();
  const online = useOnline();
  const add = useAddRouteToTrip(route);
  const [picked, setPicked] = useState('');
  const tripId = picked || trips.data?.[0]?.id || '';

  if (trips.isPending) return <p className="text-sm text-muted-foreground">Loading your trips…</p>;
  if (trips.isError)
    return <p className="text-sm text-muted-foreground">Could not load your trips.</p>;
  if (trips.data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        You have no trips yet.{' '}
        <Link to="/trips" className="underline">
          Start one
        </Link>
        , then come back to add this route.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="add-to-trip">Trip</Label>
      <div className="flex flex-wrap gap-2">
        <select
          id="add-to-trip"
          className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
          value={tripId}
          onChange={(event) => setPicked(event.target.value)}
        >
          {trips.data.map((trip) => (
            <option key={trip.id} value={trip.id}>
              {trip.name}
            </option>
          ))}
        </select>
        <Button
          variant="outline"
          disabled={!online || !tripId || add.isPending}
          onClick={() => add.mutate(tripId)}
        >
          <CalendarPlusIcon />
          {add.isPending ? 'Adding…' : 'Add to trip'}
        </Button>
      </div>
      {!online && (
        <p className="text-sm text-muted-foreground">
          You're offline. Adding to a trip needs a connection.
        </p>
      )}
      {add.isSuccess && (
        <p role="status" className="text-sm">
          Added to the last day of{' '}
          <Link to="/trips/$id" params={{ id: add.data.id }} className="underline">
            {add.data.name}
          </Link>
          .
        </p>
      )}
      {add.isError && (
        <p role="alert" className="text-sm text-destructive">
          {tripErrorMessage(add.error)}
        </p>
      )}
    </div>
  );
}
