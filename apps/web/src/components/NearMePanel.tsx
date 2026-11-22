import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { LocateFixedIcon, XIcon } from 'lucide-react';
import { NEAR_ME_RADII_KM, type NearMeRadiusKm } from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { Toggle } from '@/components/ui/toggle';
import { LocationDeniedError, locate } from '@/lib/locate';
import { awayLabel, type NearRoute, type NearSearch } from '@/lib/use-near-routes';

export interface NearMePanelProps {
  search: NearSearch | null;
  onSearchChange: (search: NearSearch | null) => void;
  /** What the current search found. */
  results: NearResults;
  /** The radius to search with when a search starts. */
  radiusKm: NearMeRadiusKm;
  onRadiusChange: (radiusKm: NearMeRadiusKm) => void;
}

/** The routes a near me search found, or why it hasn't. */
export interface NearResults {
  routes: NearRoute[] | undefined;
  isError: boolean;
  retry: () => void;
}

type LocateState = { status: 'idle' | 'locating' } | { status: 'failed'; message: string };

/**
 * Finds routes near the rider: their location, a radius, and the routes
 * passing within it, nearest first.
 */
export function NearMePanel({
  search,
  onSearchChange,
  results,
  radiusKm,
  onRadiusChange,
}: NearMePanelProps) {
  const [locating, setLocating] = useState<LocateState>({ status: 'idle' });

  const searchFromMyLocation = async () => {
    setLocating({ status: 'locating' });
    try {
      const point = await locate();
      setLocating({ status: 'idle' });
      onSearchChange({ point, radiusKm });
    } catch (error) {
      setLocating({
        status: 'failed',
        message:
          error instanceof LocationDeniedError
            ? 'Location access is off. Allow it in your browser to find routes near you.'
            : 'Could not find your location. Try again.',
      });
    }
  };

  const changeRadius = (next: NearMeRadiusKm) => {
    onRadiusChange(next);
    if (search) onSearchChange({ ...search, radiusKm: next });
  };

  return (
    <section aria-labelledby="near-me-heading" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="near-me-heading" className="text-sm font-semibold">
          Near me
        </h2>
        {search && (
          <Button variant="ghost" size="sm" onClick={() => onSearchChange(null)}>
            <XIcon />
            Clear
          </Button>
        )}
      </div>

      <div role="group" aria-label="Distance" className="flex flex-wrap gap-1">
        {NEAR_ME_RADII_KM.map((km) => (
          <Toggle
            key={km}
            variant="outline"
            size="sm"
            pressed={km === radiusKm}
            onPressedChange={(pressed) => pressed && changeRadius(km)}
          >
            {km} km
          </Toggle>
        ))}
      </div>

      {!search && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          disabled={locating.status === 'locating'}
          onClick={() => void searchFromMyLocation()}
        >
          <LocateFixedIcon />
          {locating.status === 'locating' ? 'Finding you…' : 'Use my location'}
        </Button>
      )}
      {locating.status === 'failed' && (
        <p role="alert" className="text-sm text-destructive">
          {locating.message}
        </p>
      )}

      {search && <NearRoutesList results={results} radiusKm={search.radiusKm} />}
    </section>
  );
}

function NearRoutesList({ results, radiusKm }: { results: NearResults; radiusKm: number }) {
  if (results.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Could not search near you.{' '}
        <button type="button" className="underline" onClick={results.retry}>
          Try again
        </button>
      </p>
    );
  }
  if (!results.routes) return <p className="text-sm text-muted-foreground">Searching…</p>;
  if (results.routes.length === 0) {
    return <p className="text-sm text-muted-foreground">No routes within {radiusKm} km.</p>;
  }

  return (
    <ol aria-label="Routes near you" className="flex flex-col gap-1">
      {results.routes.map((route) => (
        <li key={route.id}>
          <Link
            to="/routes/$id"
            params={{ id: route.id }}
            className="flex flex-col rounded-lg px-2 py-1.5 text-sm hover:bg-muted"
          >
            <span className="font-medium">{route.name}</span>
            <span className="text-xs text-muted-foreground">{awayLabel(route.awayKm)}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
