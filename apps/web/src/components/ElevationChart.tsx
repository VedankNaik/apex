import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ROUTE_COLOR } from '@/components/map/leaflet';
import type { ProfilePoint } from '@/lib/elevation-profile';
import { cn } from '@/lib/utils';

export interface ElevationChartProps {
  profile: ProfilePoint[];
  className?: string;
}

/**
 * The plot is drawn in this fixed space and stretched to the container, so it
 * fills any width; strokes opt out of the stretch to stay 2px.
 */
const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 100;

/** Headroom above and below the line, so a flat route isn't a line on the axis. */
const MIN_ELEVATION_SPAN_M = 20;

/**
 * Elevation against distance ridden, as an area under a line in the route's
 * map colour. Hovering — or arrow keys once focused — reads off the nearest point.
 */
export function ElevationChart({ profile, className }: ElevationChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const totalKm = profile[profile.length - 1].distanceKm;
  const elevations = profile.map((point) => point.elevationM);
  // Reduced, not spread: a long GPX track can exceed the spread argument limit.
  const lowestM = elevations.reduce((a, b) => Math.min(a, b));
  const highestM = elevations.reduce((a, b) => Math.max(a, b));
  const padM = Math.max(MIN_ELEVATION_SPAN_M - (highestM - lowestM), 0) / 2;
  const floorM = lowestM - padM;
  const ceilingM = highestM + padM;

  const x = (distanceKm: number) => (totalKm === 0 ? 0 : (distanceKm / totalKm) * VIEW_WIDTH);
  const y = (elevationM: number) =>
    VIEW_HEIGHT - ((elevationM - floorM) / (ceilingM - floorM)) * VIEW_HEIGHT;

  const line = profile
    .map((point) => `${x(point.distanceKm).toFixed(1)},${y(point.elevationM).toFixed(1)}`)
    .join(' L');
  const area = `M0,${VIEW_HEIGHT} L${line} L${VIEW_WIDTH},${VIEW_HEIGHT} Z`;

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const distanceKm = ((event.clientX - box.left) / box.width) * totalKm;
    setActiveIndex(nearestIndex(profile, distanceKm));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const from = activeIndex ?? (step > 0 ? -1 : profile.length);
    setActiveIndex(Math.min(Math.max(from + step, 0), profile.length - 1));
  };

  const active = activeIndex === null ? null : profile[activeIndex];
  const activeFraction = active && x(active.distanceKm) / VIEW_WIDTH;
  const activeLeft = activeFraction !== null && `${activeFraction * 100}%`;
  // Near an edge the readout hangs inward instead of centring off the chart.
  const tooltipShift =
    activeFraction === null || activeFraction < 0.15
      ? 'translate-x-0'
      : activeFraction > 0.85
        ? '-translate-x-full'
        : '-translate-x-1/2';

  return (
    <figure className={cn('flex flex-col gap-1', className)}>
      <div className="flex gap-2">
        <div className="flex w-12 shrink-0 flex-col justify-between text-right text-xs text-muted-foreground tabular-nums">
          <span>{Math.round(highestM)} m</span>
          <span>{Math.round(lowestM)} m</span>
        </div>
        <div
          role="img"
          aria-label={`Elevation from ${Math.round(lowestM)} m to ${Math.round(highestM)} m over ${totalKm.toFixed(1)} km`}
          tabIndex={0}
          className="relative h-40 flex-1 touch-none rounded-sm border-y border-border focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerMove}
          onPointerLeave={() => setActiveIndex(null)}
          onKeyDown={handleKeyDown}
          onBlur={() => setActiveIndex(null)}
        >
          <svg
            viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible"
            aria-hidden
          >
            <path d={area} fill={ROUTE_COLOR} fillOpacity={0.1} />
            <path
              d={`M${line}`}
              fill="none"
              stroke={ROUTE_COLOR}
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {active && activeLeft && (
            <>
              <div
                className="pointer-events-none absolute inset-y-0 w-px bg-foreground/40"
                style={{ left: activeLeft }}
              />
              <div
                className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background"
                style={{
                  left: activeLeft,
                  top: `${(y(active.elevationM) / VIEW_HEIGHT) * 100}%`,
                  backgroundColor: ROUTE_COLOR,
                }}
              />
              <div
                className={cn(
                  'pointer-events-none absolute top-1 rounded-md bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground tabular-nums shadow-md',
                  tooltipShift,
                )}
                style={{ left: activeLeft }}
              >
                {Math.round(active.elevationM)} m · {active.distanceKm.toFixed(1)} km
              </div>
            </>
          )}
        </div>
      </div>
      <figcaption className="flex justify-between pl-14 text-xs text-muted-foreground tabular-nums">
        <span>0 km</span>
        <span>{totalKm.toFixed(1)} km</span>
      </figcaption>
    </figure>
  );
}

/** The profile point closest to a distance along the route. */
function nearestIndex(profile: ProfilePoint[], distanceKm: number): number {
  let nearest = 0;
  for (let i = 1; i < profile.length; i += 1) {
    if (
      Math.abs(profile[i].distanceKm - distanceKm) <
      Math.abs(profile[nearest].distanceKm - distanceKm)
    ) {
      nearest = i;
    }
  }
  return nearest;
}
