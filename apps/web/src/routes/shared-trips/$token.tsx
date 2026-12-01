import { createFileRoute, Link, useLocation, useNavigate } from '@tanstack/react-router';
import { CopyPlusIcon, LogInIcon } from 'lucide-react';
import type { SharedTrip } from '@apex/contracts';
import { NotFound } from '@/components/NotFound';
import { WeatherAttribution } from '@/components/RouteForecast';
import { TripDayCard } from '@/components/TripDayCard';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';
import { signInUrl } from '@/lib/auth';
import { useAuth } from '@/lib/use-auth';
import { useOnline } from '@/lib/use-online';
import { tripErrorMessage, useCopySharedTrip, useSharedTrip } from '@/lib/use-trips';

/** A Trip opened by its share link: public, so a riding group needs no account to read it. */
export const Route = createFileRoute('/shared-trips/$token')({
  component: SharedTripPage,
});

function SharedTripPage() {
  const { token } = Route.useParams();
  const trip = useSharedTrip(token);

  if (trip.notFound) {
    return (
      <NotFound
        title="This share link no longer works"
        message="Its owner turned it off, or the link is wrong. Ask them for a new one."
      />
    );
  }
  if (trip.data) return <SharedTripPlan token={token} trip={trip.data} />;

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

function SharedTripPlan({ token, trip }: { token: string; trip: SharedTrip }) {
  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
        <header className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold">{trip.name}</h1>
            <p className="text-sm text-muted-foreground">
              Planned by{' '}
              <Link
                to="/contributors/$id"
                params={{ id: trip.owner.id }}
                className="font-medium text-foreground hover:underline"
              >
                {trip.owner.name}
              </Link>
            </p>
          </div>
          <CopyTrip token={token} />
        </header>

        {trip.days.length === 0 ? (
          <p className="text-sm text-muted-foreground">No routes planned yet.</p>
        ) : (
          trip.days.map((_, day) => (
            <TripDayCard key={day} days={trip.days} day={day} startDate={trip.startDate} />
          ))
        )}
        {trip.startDate && trip.days.length > 0 && <WeatherAttribution />}
      </div>
    </main>
  );
}

/** Copies the plan into the Member's own Trips; anyone else is offered sign-in first. */
function CopyTrip({ token }: { token: string }) {
  const { user, isPending: authPending } = useAuth();
  const online = useOnline();
  const copy = useCopySharedTrip(token);
  const navigate = useNavigate();
  const location = useLocation();

  if (authPending) return null;
  if (!user) {
    return (
      <Button asChild variant="outline" size="sm" className="self-start">
        <a href={signInUrl(location.href)}>
          <LogInIcon />
          Sign in to copy this trip
        </a>
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={!online || copy.isPending}
        onClick={() =>
          copy.mutate(undefined, {
            onSuccess: (trip) => void navigate({ to: '/trips/$id', params: { id: trip.id } }),
          })
        }
      >
        <CopyPlusIcon />
        {copy.isPending ? 'Copying…' : 'Copy to my trips'}
      </Button>
      {!online && (
        <p className="text-sm text-muted-foreground">
          You're offline. Copying a trip needs a connection.
        </p>
      )}
      {copy.isError && (
        <p role="alert" className="text-sm text-destructive">
          {copy.error instanceof ApiError && copy.error.status === 404
            ? 'Its owner turned this link off, so it can’t be copied.'
            : tripErrorMessage(copy.error)}
        </p>
      )}
    </div>
  );
}
