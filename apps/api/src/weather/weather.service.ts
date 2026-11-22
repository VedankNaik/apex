import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { routes, withoutDeleted, type Database } from '@apex/db';
import {
  FORECAST_DAYS,
  FORECAST_PLACES,
  forecastRange,
  haversineKm,
  type RouteWeather,
} from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';
import type { LonLat } from '@api/routing/providers';
import { WeatherProvider, type DailyForecast } from './weather.provider';

/** A Route's forecast for a day, at its start, middle and end. */
@Injectable()
export class WeatherService {
  private readonly logger = new Logger(WeatherService.name);

  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly weather: WeatherProvider,
  ) {}

  async forRoute(routeId: string, date: string): Promise<RouteWeather> {
    const { first, last } = forecastRange();
    if (date < first || date > last) {
      throw new BadRequestException(
        `Forecasts cover the next ${FORECAST_DAYS} days only. Pick a date from ${first} to ${last}.`,
      );
    }

    const [route] = await this.db
      .select({ geometry: routes.geometry })
      .from(routes)
      .where(withoutDeleted(routes, eq(routes.id, routeId)));
    if (!route) throw new NotFoundException(`Route ${routeId} not found`);

    const points = startMiddleEnd(route.geometry.coordinates);
    let forecasts: DailyForecast[];
    try {
      forecasts = await this.weather.forecast(points, date);
    } catch (error) {
      this.logger.warn(`Weather failed: ${String(error)}`);
      throw new BadGatewayException('Could not load the forecast. Try again.');
    }

    return {
      date,
      points: FORECAST_PLACES.map((place, i) => ({
        place,
        position: points[i],
        forecast: forecasts[i],
      })),
    };
  }
}

/** The line's first point, the point nearest halfway along it, and its last. */
function startMiddleEnd(line: LonLat[]): [LonLat, LonLat, LonLat] {
  const along = [0];
  for (let i = 1; i < line.length; i++) {
    along.push(along[i - 1] + haversineKm(line[i - 1], line[i]));
  }
  const half = along[along.length - 1] / 2;
  let middle = 0;
  for (let i = 1; i < line.length; i++) {
    if (Math.abs(along[i] - half) < Math.abs(along[middle] - half)) middle = i;
  }
  return [line[0], line[middle], line[line.length - 1]];
}
