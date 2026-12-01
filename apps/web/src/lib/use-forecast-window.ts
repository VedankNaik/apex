import { useEffect, useState } from 'react';
import { forecastWindow, nextDayChange, type ForecastWindow } from './forecast-window';

/**
 * The rider's today and the forecast range, kept current: a page left open
 * past midnight, the rider's or UTC's, moves on with the clock.
 */
export function useForecastWindow(): ForecastWindow {
  const [current, setCurrent] = useState(() => forecastWindow());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const now = new Date();
      // A moment past the change, so the new day has surely begun.
      timer = setTimeout(
        () => {
          setCurrent(forecastWindow());
          schedule();
        },
        nextDayChange(now).getTime() - now.getTime() + 1000,
      );
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);

  return current;
}
