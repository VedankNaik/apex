import { useId, useState } from 'react';
import { TriangleAlertIcon } from 'lucide-react';
import {
  forecastRange,
  forecastRangeMessage,
  isInForecastRange,
  type Route,
} from '@apex/contracts';
import { RouteForecast, WeatherAttribution } from '@/components/RouteForecast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { monsoonMonthsLabel, needsMonsoonWarning } from '@/lib/monsoon-warning';
import { localToday } from '@/lib/rides';

/**
 * The forecast along a route for a day the rider picks, at its start, middle
 * and end, and a monsoon warning when the route is best avoided then. Any day
 * from today on can be picked, so a ride planned months ahead still gets the
 * warning: it needs no forecast, and shows even when the weather can't load.
 */
export function WeatherSection({ route }: { route: Pick<Route, 'id' | 'tags'> }) {
  const [range] = useState(() => forecastRange());
  // The rider's own today, unless their clock is behind the range's first day.
  const [earliest] = useState(() => (localToday() < range.first ? range.first : localToday()));
  const [date, setDate] = useState(earliest);
  const inRange = isInForecastRange(date, range);
  const dateId = useId();

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Weather</h2>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={dateId}>Ride date</Label>
        <Input
          id={dateId}
          type="date"
          className="w-auto self-start"
          min={earliest}
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </div>

      {date && needsMonsoonWarning(route.tags, date) && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm"
        >
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-600" />
          Monsoon warning: this route is tagged "Avoid monsoon", and that date falls in the monsoon
          ({monsoonMonthsLabel()}). Expect heavy rain, landslides and slippery roads.
        </p>
      )}

      {date &&
        (inRange ? (
          <RouteForecast routeId={route.id} date={date} label="Forecast along the route" />
        ) : (
          <p className="text-sm text-muted-foreground">{forecastRangeMessage(range)}</p>
        ))}

      <WeatherAttribution />
    </section>
  );
}
