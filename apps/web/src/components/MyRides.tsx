import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Trash2Icon } from 'lucide-react';
import type { Ride } from '@apex/contracts';
import { RideReportField } from '@/components/RideReportField';
import { RidesMap } from '@/components/map/RidesMap';
import { Button } from '@/components/ui/button';
import { queueRideReport } from '@/lib/outbox-rides';
import { outboxCollection } from '@/lib/outbox-store';
import { formatRideDate } from '@/lib/rides';
import { useOnline } from '@/lib/use-online';
import { useDeleteRideReport, useSaveRideReport } from '@/lib/use-ride-reports';
import { useDeleteRide, useMyRides } from '@/lib/use-rides';

/**
 * The signed-in Member's private ride log: a map of the routes they've ridden,
 * then every Ride, newest first.
 */
export function MyRides() {
  const rides = useMyRides();
  const geometries = useMemo(() => {
    const byRoute = new Map((rides.data ?? []).map((ride) => [ride.route.id, ride.route.geometry]));
    return [...byRoute.values()];
  }, [rides.data]);

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">
        My rides{rides.data && rides.data.length > 0 && ` (${rides.data.length})`}
      </h2>
      {rides.isPending && <p className="text-sm text-muted-foreground">Loading your rides…</p>}
      {rides.isError && (
        <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
          <p>Could not load your rides.</p>
          <Button variant="outline" size="sm" onClick={() => void rides.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {rides.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          You haven't logged any rides yet. Tap "Log a ride" on a route you've ridden and it shows
          up here. Only you can see your rides.
        </p>
      )}
      {rides.data && rides.data.length > 0 && (
        <>
          <RidesMap geometries={geometries} className="z-0 h-56 rounded-xl md:h-72" />
          <ul className="flex flex-col gap-2">
            {rides.data.map((ride) => (
              <li key={ride.id}>
                <RideListItem ride={ride} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function RideListItem({ ride }: { ride: Ride }) {
  const online = useOnline();
  const remove = useDeleteRide();
  const date = formatRideDate(ride.rideDate);

  return (
    <div className="flex flex-col gap-1 rounded-xl border p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <Link
            to="/routes/$id"
            params={{ id: ride.route.id }}
            className="truncate font-medium hover:underline"
          >
            {ride.route.name}
          </Link>
          <span className="text-sm text-muted-foreground">{date}</span>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Delete ride of ${ride.route.name} on ${date}`}
          disabled={!online || remove.isPending}
          onClick={() => remove.mutate(ride)}
        >
          <Trash2Icon />
        </Button>
      </div>
      {remove.isError && (
        <p role="alert" className="text-sm text-destructive">
          {remove.error.message}
        </p>
      )}
      <OwnRideReportEditor ride={ride} date={date} />
    </div>
  );
}

/**
 * The Member's Ride report on one Ride: read it, add one, edit it or delete
 * it. Anyone can read it on the route; only its author can change it, here.
 * One written with no connection waits in the Outbox.
 */
function OwnRideReportEditor({ ride, date }: { ride: Ride; date: string }) {
  const online = useOnline();
  const save = useSaveRideReport();
  const remove = useDeleteRideReport();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [queueOutcome, setQueueOutcome] = useState<'saved' | 'failed' | null>(null);
  const busy = save.isPending || remove.isPending;
  const error =
    save.error ??
    remove.error ??
    (queueOutcome === 'failed'
      ? new Error("Your report couldn't be saved on this device. Try again.")
      : null);
  const reportName = `ride report for ${ride.route.name} on ${date}`;

  if (editing) {
    return (
      <form
        aria-label={ride.report ? `Edit ${reportName}` : `Add ${reportName}`}
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          remove.reset();
          if (!online) {
            queueRideReport(outboxCollection, {
              rideId: ride.id,
              routeName: ride.route.name,
              rideDate: ride.rideDate,
              text,
            }).then(
              () => {
                setQueueOutcome('saved');
                setEditing(false);
              },
              () => setQueueOutcome('failed'),
            );
            return;
          }
          save.mutate({ ride, text: text.trim() }, { onSuccess: () => setEditing(false) });
        }}
      >
        <RideReportField
          id={`ride-report-${ride.id}`}
          label="Ride report"
          value={text}
          onChange={setText}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" disabled={!text.trim() || busy}>
            {save.isPending ? 'Saving…' : 'Save report'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => {
              save.reset();
              setEditing(false);
            }}
          >
            Cancel
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error.message}
          </p>
        )}
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {ride.report && <p className="text-sm whitespace-pre-line">{ride.report.text}</p>}
      <div className="flex flex-wrap gap-1">
        <Button
          variant="link"
          size="sm"
          className="h-auto px-0"
          aria-label={ride.report ? `Edit ${reportName}` : `Add ${reportName}`}
          disabled={busy}
          onClick={() => {
            remove.reset();
            setQueueOutcome(null);
            setText(ride.report?.text ?? '');
            setEditing(true);
          }}
        >
          {ride.report ? 'Edit report' : 'Add a report'}
        </Button>
        {ride.report && (
          <Button
            variant="link"
            size="sm"
            className="h-auto px-0 pl-3 text-destructive"
            aria-label={`Delete ${reportName}`}
            disabled={!online || busy}
            onClick={() => remove.mutate(ride)}
          >
            {remove.isPending ? 'Deleting…' : 'Delete report'}
          </Button>
        )}
      </div>
      {queueOutcome === 'saved' && (
        <p role="status" className="text-sm text-muted-foreground">
          Report saved on this device. It's sent once you're back online.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}
    </div>
  );
}
