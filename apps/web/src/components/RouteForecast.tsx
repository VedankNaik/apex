import { CloudRainIcon } from 'lucide-react';
import type { DailyForecast } from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { useRouteWeather } from '@/lib/use-route-weather';

const PLACE_LABELS = { start: 'Start', middle: 'Middle', end: 'End' } as const;

export interface RouteForecastProps {
  routeId: string;
  /** A day within `forecastRange()`, `YYYY-MM-DD`. */
  date: string;
  /** Names the list, so several on one page can be told apart. */
  label: string;
}

/**
 * A route's forecast for one day at its start, middle and end, or why it
 * didn't load with a way to try again.
 */
export function RouteForecast({ routeId, date, label }: RouteForecastProps) {
  const weather = useRouteWeather(routeId, date);

  if (weather.isError) {
    return (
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
    );
  }
  if (!weather.data) {
    return <p className="text-sm text-muted-foreground">Loading the forecast…</p>;
  }
  return (
    <ul aria-label={label} className="grid gap-3 sm:grid-cols-3">
      {weather.data.points.map(({ place, forecast }) => (
        <li key={place} className="flex flex-col gap-1 rounded-xl border p-3 text-sm">
          <span className="font-medium">{PLACE_LABELS[place]}</span>
          <ForecastLines forecast={forecast} />
        </li>
      ))}
    </ul>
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

/** The credit Open-Meteo's terms ask for wherever its forecasts show (ADR-0012). */
export function WeatherAttribution() {
  return (
    <p className="text-xs text-muted-foreground">
      Weather data by{' '}
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">
        Open-Meteo.com
      </a>
    </p>
  );
}
