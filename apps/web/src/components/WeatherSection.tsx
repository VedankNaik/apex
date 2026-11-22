import { useId, useState } from 'react';
import { CloudRainIcon, TriangleAlertIcon } from 'lucide-react';
import {
  forecastRange,
  forecastRangeMessage,
  isInForecastRange,
  type DailyForecast,
  type Route,
} from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { monsoonMonthsLabel, needsMonsoonWarning } from '@/lib/monsoon-warning';
import { localToday } from '@/lib/rides';
import { useRouteWeather } from '@/lib/use-route-weather';

const PLACE_LABELS = { start: 'Start', middle: 'Middle', end: 'End' } as const;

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
  const weather = useRouteWeather(route.id, date && inRange ? date : null);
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

      {!date ? null : !inRange ? (
        <p className="text-sm text-muted-foreground">{forecastRangeMessage(range)}</p>
      ) : weather.isError ? (
        <p role="alert" className="text-sm text-muted-foreground">
          {weather.error.message}{' '}
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() => void weather.refetch()}
          >
            Try again
          </Button>
        </p>
      ) : weather.data ? (
        <ul aria-label="Forecast along the route" className="grid gap-3 sm:grid-cols-3">
          {weather.data.points.map(({ place, forecast }) => (
            <li key={place} className="flex flex-col gap-1 rounded-xl border p-3 text-sm">
              <span className="font-medium">{PLACE_LABELS[place]}</span>
              <ForecastLines forecast={forecast} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Loading the forecast…</p>
      )}

      <p className="text-xs text-muted-foreground">
        Weather data by{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">
          Open-Meteo.com
        </a>
      </p>
    </section>
  );
}

function ForecastLines({ forecast }: { forecast: DailyForecast }) {
  return (
    <>
      <span className="text-lg font-semibold tabular-nums">
        {Math.round(forecast.minTempC)}–{Math.round(forecast.maxTempC)} °C
      </span>
      <span className="flex items-center gap-1 text-muted-foreground">
        <CloudRainIcon className="size-3.5" />
        {Math.round(forecast.rainChancePercent)}% rain · {forecast.rainMm} mm
      </span>
      <span className="text-muted-foreground">
        Wind up to {Math.round(forecast.maxWindKmh)} km/h
      </span>
    </>
  );
}
