import { useState } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { BikeIcon } from 'lucide-react';
import type { Route } from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { signInUrl } from '@/lib/auth';
import { formatRideDate, LOG_RIDE_OFFLINE_MESSAGE, localToday, rideDateError } from '@/lib/rides';
import { useAuth } from '@/lib/use-auth';
import { useOnline } from '@/lib/use-online';
import { useLogRide } from '@/lib/use-rides';

/**
 * "Log a ride": the signed-in Member records that they rode this route on a
 * day, today unless they pick an earlier one. An anonymous rider is offered
 * sign-in instead. Contributors may log their own routes.
 */
export function LogRideSection({ route }: { route: Route }) {
  const { user, isPending: authPending } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [logged, setLogged] = useState<string | null>(null);

  if (authPending) return null;

  if (!user) {
    return (
      <Button asChild variant="outline" className="self-start">
        <a href={signInUrl(location.href)}>
          <BikeIcon />
          Sign in to log a ride
        </a>
      </Button>
    );
  }

  return (
    <section aria-label="Log a ride" className="flex flex-col gap-2">
      {open ? (
        <LogRideForm
          route={route}
          onDone={(rideDate) => {
            setOpen(false);
            setLogged(rideDate);
          }}
          onCancel={() => setOpen(false)}
        />
      ) : (
        <LogRideButton
          onClick={() => {
            setLogged(null);
            setOpen(true);
          }}
        />
      )}
      {logged && (
        <p role="status" className="text-sm text-muted-foreground">
          Ride logged for {formatRideDate(logged)}.{' '}
          <Link to="/profile" className="underline underline-offset-2 hover:text-foreground">
            See my rides
          </Link>
        </p>
      )}
    </section>
  );
}

function LogRideButton({ onClick }: { onClick: () => void }) {
  const online = useOnline();
  return (
    <>
      <Button variant="outline" className="self-start" disabled={!online} onClick={onClick}>
        <BikeIcon />
        Log a ride
      </Button>
      {!online && <p className="text-xs text-muted-foreground">{LOG_RIDE_OFFLINE_MESSAGE}</p>}
    </>
  );
}

function LogRideForm({
  route,
  onDone,
  onCancel,
}: {
  route: Route;
  onDone: (rideDate: string) => void;
  onCancel: () => void;
}) {
  const online = useOnline();
  const logRide = useLogRide(route);
  // Fixed when the form opens, so the default and the limit agree.
  const [today] = useState(() => localToday());
  const [rideDate, setRideDate] = useState(today);
  const [invalid, setInvalid] = useState<string | null>(null);
  const error = invalid ?? logRide.error?.message;

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const problem = rideDateError(rideDate, today);
        setInvalid(problem);
        if (problem) return;
        logRide.mutate(rideDate, { onSuccess: () => onDone(rideDate) });
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ride-date">Ride date</Label>
        <Input
          id="ride-date"
          type="date"
          className="w-auto self-start"
          value={rideDate}
          max={today}
          onChange={(event) => setRideDate(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={logRide.isPending || !online}>
          {logRide.isPending ? 'Saving…' : 'Save ride'}
        </Button>
        <Button type="button" variant="outline" disabled={logRide.isPending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
      {!online && <p className="text-xs text-muted-foreground">{LOG_RIDE_OFFLINE_MESSAGE}</p>}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
