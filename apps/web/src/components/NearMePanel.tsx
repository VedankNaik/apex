import { useId, useRef, useState, type FormEvent, type RefObject } from 'react';
import { Link } from '@tanstack/react-router';
import { LocateFixedIcon, SearchIcon, XIcon } from 'lucide-react';
import {
  MAX_CITY_NAME_LENGTH,
  NEAR_ME_RADII_KM,
  type NearMeRadiusKm,
  type Place,
} from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Toggle } from '@/components/ui/toggle';
import { findPlace, shortPlaceName } from '@/lib/find-place';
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
 * Finds routes near the rider: their location or a city they type, a radius,
 * and the routes passing within it, nearest first. A rider who won't share
 * their location is pointed at the city field instead.
 */
export function NearMePanel({
  search,
  onSearchChange,
  results,
  radiusKm,
  onRadiusChange,
}: NearMePanelProps) {
  const [locating, setLocating] = useState<LocateState>({ status: 'idle' });
  const cityInputRef = useRef<HTMLInputElement>(null);
  // The panel shows twice, in the sidebar and the phone's drawer, so ids are made per instance.
  const headingId = useId();

  const searchFromMyLocation = async () => {
    setLocating({ status: 'locating' });
    try {
      const point = await locate();
      setLocating({ status: 'idle' });
      onSearchChange({ point, radiusKm });
    } catch (error) {
      const denied = error instanceof LocationDeniedError;
      setLocating({
        status: 'failed',
        message: denied
          ? 'Location access is off. Type a city instead.'
          : 'Could not find your location. Try again, or type a city.',
      });
      if (denied) cityInputRef.current?.focus();
    }
  };

  const changeRadius = (next: NearMeRadiusKm) => {
    onRadiusChange(next);
    if (search) onSearchChange({ ...search, radiusKm: next });
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id={headingId} className="text-sm font-semibold">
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

      {search ? (
        <>
          <p className="text-sm text-muted-foreground">
            Within {search.radiusKm} km of {search.placeName ?? 'you'}
          </p>
          <NearRoutesList results={results} radiusKm={search.radiusKm} />
        </>
      ) : (
        <>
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
          {locating.status === 'failed' && (
            <p role="alert" className="text-sm text-destructive">
              {locating.message}
            </p>
          )}
          <CityForm
            inputRef={cityInputRef}
            onFound={(place) =>
              onSearchChange({
                point: place.position,
                radiusKm,
                placeName: shortPlaceName(place.name),
              })
            }
          />
        </>
      )}
    </section>
  );
}

/** A typed city, looked up when the rider submits it, never as they type (ADR-0012). */
function CityForm({
  inputRef,
  onFound,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  onFound: (place: Place) => void;
}) {
  const [city, setCity] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!city.trim()) return;
    setPending(true);
    setError(null);
    try {
      onFound(await findPlace(city));
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <form className="flex flex-col gap-1.5" onSubmit={(event) => void submit(event)}>
      <label htmlFor={inputId} className="text-xs text-muted-foreground">
        Or search from a city
      </label>
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          id={inputId}
          value={city}
          placeholder="Lonavala"
          autoComplete="address-level2"
          maxLength={MAX_CITY_NAME_LENGTH}
          aria-invalid={error !== null}
          onChange={(event) => setCity(event.target.value)}
        />
        <Button type="submit" variant="outline" size="sm" disabled={pending || !city.trim()}>
          <SearchIcon />
          {pending ? 'Finding…' : 'Search'}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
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
