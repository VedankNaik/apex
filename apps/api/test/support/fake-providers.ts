import {
  GeocodingProvider,
  type GeocodedPlace,
} from '@api/geocoding/geocoding.provider';
import {
  LinkExpander,
  UnreadableLinkError,
} from '@api/link-import/link-expander';
import {
  PointsOfInterestProvider,
  type PointOfInterest,
} from '@api/points-of-interest/points-of-interest.provider';
import {
  ElevationProvider,
  RoutingProvider,
  type LonLat,
} from '@api/routing/providers';
import {
  WeatherProvider,
  type DailyForecast,
} from '@api/weather/weather.provider';

/**
 * Stands in for the routing provider so no suite touches the network
 * (ADR-0011). Echoes the waypoints back as the path unless a test sets one.
 */
export class FakeRoutingProvider extends RoutingProvider {
  path: LonLat[] | null = null;
  fail = false;
  readonly requests: LonLat[][] = [];

  route(waypoints: LonLat[]): Promise<LonLat[]> {
    this.requests.push(waypoints);
    if (this.fail) return Promise.reject(new Error('routing down'));
    return Promise.resolve(this.path ?? waypoints);
  }

  reset(): void {
    this.path = null;
    this.fail = false;
    this.requests.length = 0;
  }
}

/** Elevation is ten times the latitude, so a test can predict every value. */
export class FakeElevationProvider extends ElevationProvider {
  fail = false;
  readonly requests: LonLat[][] = [];

  lookup(points: LonLat[]): Promise<number[]> {
    this.requests.push(points);
    if (this.fail) return Promise.reject(new Error('elevation down'));
    return Promise.resolve(points.map(([, lat]) => Math.round(lat * 10)));
  }

  reset(): void {
    this.fail = false;
    this.requests.length = 0;
  }
}

/**
 * Stands in for the short-link expander so no suite touches the network. A
 * short link expands to whatever a test registered for it.
 */
export class FakeLinkExpander extends LinkExpander {
  readonly expansions = new Map<string, string>();
  fail = false;
  readonly requests: string[] = [];

  expand(shortUrl: string): Promise<string> {
    this.requests.push(shortUrl);
    if (this.fail) return Promise.reject(new Error('expander down'));
    const expanded = this.expansions.get(shortUrl);
    if (!expanded) return Promise.reject(new UnreadableLinkError());
    return Promise.resolve(expanded);
  }

  reset(): void {
    this.expansions.clear();
    this.fail = false;
    this.requests.length = 0;
  }
}

/**
 * Stands in for the Points of interest provider so no suite touches the
 * network (ADR-0012). Answers with whatever a test put in `points`.
 */
export class FakePointsOfInterestProvider extends PointsOfInterestProvider {
  points: PointOfInterest[] = [];
  fail = false;
  readonly requests: { line: LonLat[]; withinM: number }[] = [];

  near(line: LonLat[], withinM: number): Promise<PointOfInterest[]> {
    this.requests.push({ line, withinM });
    if (this.fail) return Promise.reject(new Error('points of interest down'));
    return Promise.resolve(this.points);
  }

  reset(): void {
    this.points = [];
    this.fail = false;
    this.requests.length = 0;
  }
}

const FAKE_DAILY_FORECAST: DailyForecast = {
  minTempC: 18,
  maxTempC: 29,
  rainChancePercent: 10,
  rainMm: 0,
  maxWindKmh: 14,
};

/**
 * Stands in for the weather provider so no suite touches the network
 * (ADR-0012). Every point gets `daily` unless a test sets one per point.
 */
export class FakeWeatherProvider extends WeatherProvider {
  daily: DailyForecast = { ...FAKE_DAILY_FORECAST };
  /** Per-point answers, in order; overrides `daily` when set. */
  perPoint: DailyForecast[] | null = null;
  fail = false;
  readonly requests: { points: LonLat[]; date: string }[] = [];

  forecast(points: LonLat[], date: string): Promise<DailyForecast[]> {
    this.requests.push({ points, date });
    if (this.fail) return Promise.reject(new Error('weather down'));
    return Promise.resolve(this.perPoint ?? points.map(() => this.daily));
  }

  reset(): void {
    this.daily = { ...FAKE_DAILY_FORECAST };
    this.perPoint = null;
    this.fail = false;
    this.requests.length = 0;
  }
}

/**
 * Stands in for the geocoder so no suite touches the network (ADR-0012). A
 * city is found only if a test registered it under exactly what is searched.
 */
export class FakeGeocodingProvider extends GeocodingProvider {
  readonly places = new Map<string, GeocodedPlace>();
  fail = false;
  /** While set, answers wait for it — so a test can have searches overlap. */
  gate: Promise<void> | null = null;
  readonly requests: string[] = [];

  async find(city: string): Promise<GeocodedPlace | null> {
    this.requests.push(city);
    await this.gate;
    if (this.fail) throw new Error('geocoding down');
    return this.places.get(city) ?? null;
  }

  reset(): void {
    this.places.clear();
    this.fail = false;
    this.gate = null;
    this.requests.length = 0;
  }
}
