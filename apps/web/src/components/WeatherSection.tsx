import { useId, useState } from 'react';
import { forecastRangeMessage, isInForecastRange, type Route } from '@apex/contracts';
import { MonsoonWarning } from '@/components/MonsoonWarning';
import { RouteForecast, WeatherAttribution } from '@/components/RouteForecast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { needsMonsoonWarning } from '@/lib/monsoon-warning';
import { useForecastWindow } from '@/lib/use-forecast-window';

/**
 * The forecast along a route for a day the rider picks, at its start, middle
 * and end, and a monsoon warning when the route is best avoided then. Any day
 * from today on can be picked, so a ride planned months ahead still gets the
 * warning: it needs no forecast, and shows even when the weather can't load.
 */
export function WeatherSection({ route }: { route: Pick<Route, 'id' | 'tags'> }) {
  const { today, range } = useForecastWindow();
  // The rider's own today, unless their clock is behind the range's first day.
  const earliest = today < range.first ? range.first : today;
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
        <MonsoonWarning route="this route" day="that date" />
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
