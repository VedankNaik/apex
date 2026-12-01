import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowDownIcon, ArrowUpIcon, CornerLeftUpIcon, ScissorsIcon, XIcon } from 'lucide-react';
import { FORECAST_DAYS } from '@apex/contracts';
import { MonsoonWarning } from '@/components/MonsoonWarning';
import { NavigationActions } from '@/components/NavigationActions';
import { RouteForecast } from '@/components/RouteForecast';
import { Button } from '@/components/ui/button';
import {
  dayDate,
  dayForecast,
  dayTotals,
  formatDayDate,
  joinWithPreviousDay,
  moveDay,
  moveEntry,
  removeEntry,
  splitDayBefore,
  type TripDays,
} from '@/lib/trip-days';
import { needsMonsoonWarning } from '@/lib/monsoon-warning';
import { useForecastWindow } from '@/lib/use-forecast-window';

export interface TripDayCardProps {
  /** The whole Trip's days: an edit changes them all, as a save replaces them. */
  days: TripDays;
  /** Which day this is, as an index into `days`. */
  day: number;
  /** The Trip's start date. Given one, the day shows its date and each route's weather. */
  startDate?: string | null;
  /** Whether the buttons work: false offline or mid-save. */
  editable?: boolean;
  /** The days after an edit. Left out, the day is read-only and shows no buttons. */
  onChange?: (days: TripDays) => void;
}

/**
 * One day of a Trip: its totals, and each route with the open in navigation
 * actions. On a dated Trip it shows its date, each route's forecast for it
 * or why there is none, and the monsoon warning where a route needs it.
 * Given `onChange`, it also reorders, splits, joins and removes.
 */
export function TripDayCard({
  days,
  day,
  startDate,
  editable = false,
  onChange,
}: TripDayCardProps) {
  const { today, range } = useForecastWindow();
  const entries = days[day];
  const totals = dayTotals(entries);
  const label = `Day ${day + 1}`;
  const date = startDate ? dayDate(startDate, day) : null;
  const forecast = date ? dayForecast(date, range, today) : null;

  return (
    <section aria-label={label} className="flex flex-col gap-3 rounded-xl border p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col">
          <h2 className="text-lg font-semibold">{label}</h2>
          {date && (
            <time dateTime={date} className="text-sm font-medium">
              {formatDayDate(date)}
            </time>
          )}
          <p className="text-sm text-muted-foreground">
            {totals.distanceKm.toFixed(1)} km · {totals.elevationGainM} m climb
            {totals.removedCount > 0 &&
              ` · ${totals.removedCount === 1 ? '1 route' : `${totals.removedCount} routes`} removed`}
          </p>
        </div>
        {onChange && (
          <div className="flex gap-1">
            <IconButton
              label={`Move day ${day + 1} earlier`}
              disabled={!editable || day === 0}
              onClick={() => onChange(moveDay(days, day, -1))}
            >
              <ArrowUpIcon />
            </IconButton>
            <IconButton
              label={`Move day ${day + 1} later`}
              disabled={!editable || day === days.length - 1}
              onClick={() => onChange(moveDay(days, day, 1))}
            >
              <ArrowDownIcon />
            </IconButton>
            {day > 0 && (
              <IconButton
                label={`Join day ${day + 1} onto day ${day}`}
                disabled={!editable}
                onClick={() => onChange(joinWithPreviousDay(days, day))}
              >
                <CornerLeftUpIcon />
              </IconButton>
            )}
          </div>
        )}
      </header>

      {forecast === 'past' && (
        <p className="text-sm text-muted-foreground">This day has passed, so it has no forecast.</p>
      )}
      {forecast === 'forecast' && totals.removedCount === entries.length && (
        <p className="text-sm text-muted-foreground">
          No forecast: every route on this day was removed by its contributor.
        </p>
      )}
      {forecast === 'too-far' && (
        <p className="text-sm text-muted-foreground">
          No forecast yet: forecasts cover the next {FORECAST_DAYS} days only. Check back nearer the
          day.
        </p>
      )}

      <ol className="flex flex-col gap-3">
        {entries.map((entry, index) => {
          const name = entry.route?.name ?? 'Route removed';
          return (
            <li key={`${entry.routeId}-${index}`} className="flex flex-col gap-2 border-t pt-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col">
                  {entry.route ? (
                    <Link
                      to="/routes/$id"
                      params={{ id: entry.route.id }}
                      className="font-medium hover:underline"
                    >
                      {entry.route.name}
                    </Link>
                  ) : (
                    <span className="font-medium text-muted-foreground">
                      Route removed by its contributor
                    </span>
                  )}
                  {entry.route && (
                    <span className="text-sm text-muted-foreground">
                      {entry.route.distanceKm.toFixed(1)} km · {entry.route.elevationGainM} m climb
                    </span>
                  )}
                </div>
                {onChange && (
                  <div className="flex gap-1">
                    <IconButton
                      label={`Move ${name} up`}
                      disabled={!editable || index === 0}
                      onClick={() => onChange(moveEntry(days, day, index, -1))}
                    >
                      <ArrowUpIcon />
                    </IconButton>
                    <IconButton
                      label={`Move ${name} down`}
                      disabled={!editable || index === entries.length - 1}
                      onClick={() => onChange(moveEntry(days, day, index, 1))}
                    >
                      <ArrowDownIcon />
                    </IconButton>
                    {index > 0 && (
                      <IconButton
                        label={`Start a new day at ${name}`}
                        disabled={!editable}
                        onClick={() => onChange(splitDayBefore(days, day, index))}
                      >
                        <ScissorsIcon />
                      </IconButton>
                    )}
                    <IconButton
                      label={`Remove ${name} from the trip`}
                      disabled={!editable}
                      onClick={() => onChange(removeEntry(days, day, index))}
                    >
                      <XIcon />
                    </IconButton>
                  </div>
                )}
              </div>
              {entry.route && date && needsMonsoonWarning(entry.route.tags, date) && (
                <MonsoonWarning route={entry.route.name} day="this day" />
              )}
              {entry.route && <NavigationActions route={entry.route} />}
              {entry.route && date && forecast === 'forecast' && (
                <RouteForecast
                  routeId={entry.route.id}
                  date={date}
                  label={`Forecast along ${entry.route.name}`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
