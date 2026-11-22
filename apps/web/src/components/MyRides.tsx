import { useMemo } from 'react';
import { Link } from '@tanstack/react-router';
import { Trash2Icon } from 'lucide-react';
import type { Ride } from '@apex/contracts';
import { RidesMap } from '@/components/map/RidesMap';
import { Button } from '@/components/ui/button';
import { formatRideDate } from '@/lib/rides';
import { useOnline } from '@/lib/use-online';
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
    </div>
  );
}
