import { useState } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { BikeIcon } from 'lucide-react';
import type { Route } from '@apex/contracts';
import { RideReportField } from '@/components/RideReportField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { signInUrl } from '@/lib/auth';
import { formatRideDate, LOG_RIDE_OFFLINE_MESSAGE, localToday, rideDateError } from '@/lib/rides';
import { useAuth } from '@/lib/use-auth';
import { useOnline } from '@/lib/use-online';
import { useSaveRideReport } from '@/lib/use-ride-reports';
import { useLogRide } from '@/lib/use-rides';

/** What the section says once a Ride is logged. */
interface Logged {
  rideDate: string;
  /** Why the report sent with the Ride wasn't saved, if it wasn't. */
  reportError: string | null;
}

/**
 * "Log a ride": the signed-in Member records that they rode this route on a
 * day, today unless they pick an earlier one, and can add a Ride report. An
 * anonymous rider is offered sign-in instead. Contributors may log their own
 * routes.
 */
export function LogRideSection({ route }: { route: Route }) {
  const { user, isPending: authPending } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [logged, setLogged] = useState<Logged | null>(null);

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
          onDone={(result) => {
            setOpen(false);
            setLogged(result);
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
          Ride logged for {formatRideDate(logged.rideDate)}.{' '}
          <Link to="/profile" className="underline underline-offset-2 hover:text-foreground">
            See my rides
          </Link>
        </p>
      )}
      {logged?.reportError && (
        <p role="alert" className="text-sm text-destructive">
          Your ride report wasn't saved: {logged.reportError} You can add it from My rides.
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
  onDone: (logged: Logged) => void;
  onCancel: () => void;
}) {
  const online = useOnline();
  const logRide = useLogRide(route);
  const saveReport = useSaveRideReport();
  // Fixed when the form opens, so the default and the limit agree.
  const [today] = useState(() => localToday());
  const [rideDate, setRideDate] = useState(today);
  const [report, setReport] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);
  const error = invalid ?? logRide.error?.message;
  const busy = logRide.isPending || saveReport.isPending;

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const problem = rideDateError(rideDate, today);
        setInvalid(problem);
        if (problem) return;
        const text = report.trim();
        logRide.mutate(rideDate, {
          // The report goes after its Ride, which it needs. If it fails the Ride
          // stays logged, and the report can be added from My rides.
          onSuccess: (ride) => {
            if (!text) return onDone({ rideDate, reportError: null });
            saveReport.mutate(
              { ride, text },
              {
                onSuccess: () => onDone({ rideDate, reportError: null }),
                onError: (failure) => onDone({ rideDate, reportError: failure.message }),
              },
            );
          },
        });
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
      <RideReportField
        id="log-ride-report"
        label="Ride report (optional)"
        value={report}
        onChange={setReport}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || !online}>
          {busy ? 'Saving…' : 'Save ride'}
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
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
