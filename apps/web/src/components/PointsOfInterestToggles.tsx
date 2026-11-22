import {
  POINT_OF_INTEREST_KINDS,
  type PointOfInterest,
  type PointOfInterestKind,
} from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { Toggle } from '@/components/ui/toggle';
import { POINT_OF_INTEREST_COLORS, POINT_OF_INTEREST_LABELS } from '@/lib/points-of-interest';

export interface PointsOfInterestTogglesProps {
  /** The route's places, once loaded. */
  places: PointOfInterest[] | undefined;
  isError: boolean;
  onRetry: () => void;
  hidden: ReadonlySet<PointOfInterestKind>;
  onToggle: (kind: PointOfInterestKind, shown: boolean) => void;
}

/**
 * Turns each kind of place on the route map on or off, with how many there
 * are. While the places load, or if they can't, a short line says so; the
 * rest of the page doesn't wait on them.
 */
export function PointsOfInterestToggles({
  places,
  isError,
  onRetry,
  hidden,
  onToggle,
}: PointsOfInterestTogglesProps) {
  if (isError) {
    return (
      <p role="alert" className="text-sm text-muted-foreground">
        Could not load places along this route.{' '}
        <Button variant="link" size="sm" className="h-auto p-0" onClick={onRetry}>
          Try again
        </Button>
      </p>
    );
  }
  if (!places) {
    return (
      <p className="text-sm text-muted-foreground">Finding fuel, food and stays along the route…</p>
    );
  }

  return (
    <div role="group" aria-label="Places along the route" className="flex flex-wrap gap-1.5">
      {POINT_OF_INTEREST_KINDS.map((kind) => {
        const count = places.filter((place) => place.kind === kind).length;
        return (
          <Toggle
            key={kind}
            variant="outline"
            size="sm"
            pressed={!hidden.has(kind)}
            disabled={count === 0}
            onPressedChange={(pressed) => onToggle(kind, pressed)}
          >
            <span
              aria-hidden
              className="size-2.5 rounded-full"
              style={{ backgroundColor: POINT_OF_INTEREST_COLORS[kind] }}
            />
            {POINT_OF_INTEREST_LABELS[kind]} ({count})
          </Toggle>
        );
      })}
    </div>
  );
}
