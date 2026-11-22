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
  FORECAST_PLACES,
  forecastRange,
  forecastRangeMessage,
  isInForecastRange,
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
    const range = forecastRange();
    if (!isInForecastRange(date, range)) {
      throw new BadRequestException(forecastRangeMessage(range));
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

/** The line's first point, the point halfway along it, and its last. */
function startMiddleEnd(line: LonLat[]): [LonLat, LonLat, LonLat] {
  return [line[0], halfwayAlong(line), line[line.length - 1]];
}

/** The point half the line's length from its start, between two of its points if need be. */
function halfwayAlong(line: LonLat[]): LonLat {
  const segments = line.slice(1).map((end, i) => haversineKm(line[i], end));
  let remaining = segments.reduce((total, km) => total + km, 0) / 2;
  for (let i = 0; i < segments.length; i++) {
    if (remaining <= segments[i] && segments[i] > 0) {
      const t = remaining / segments[i];
      const [lon0, lat0] = line[i];
      const [lon1, lat1] = line[i + 1];
      // To the metre: what the provider is asked about, and the API returns.
      const round = (degrees: number) => Number(degrees.toFixed(5));
      return [round(lon0 + t * (lon1 - lon0)), round(lat0 + t * (lat1 - lat0))];
    }
    remaining -= segments[i];
  }
  return line[line.length - 1];
}
