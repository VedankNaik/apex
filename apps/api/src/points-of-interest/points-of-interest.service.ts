import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import {
  routePointsOfInterest,
  routes,
  withoutDeleted,
  type Database,
} from '@apex/db';
import {
  POINT_OF_INTEREST_CORRIDOR_M,
  pointOfInterestListSchema,
  type PointOfInterest,
} from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';
import type { LonLat } from '@api/routing/providers';
import { metresFromLine } from './corridor';
import {
  PointsOfInterestProvider,
  type PointOfInterest as ProviderPointOfInterest,
} from './points-of-interest.provider';

/** How long a Route's cached list is used before the provider is asked again. */
const CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * A Route's Points of interest. The provider is slow (tens of seconds) and
 * rate-limited (ADR-0012), so each Route's list is cached in the database and
 * a fetch already running is shared by every request that arrives meanwhile.
 */
@Injectable()
export class PointsOfInterestService {
  private readonly logger = new Logger(PointsOfInterestService.name);
  private readonly fetching = new Map<string, Promise<PointOfInterest[]>>();

  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly provider: PointsOfInterestProvider,
  ) {}

  async list(routeId: string): Promise<PointOfInterest[]> {
    const [route] = await this.db
      .select({ geometry: routes.geometry })
      .from(routes)
      .where(withoutDeleted(routes, eq(routes.id, routeId)));
    if (!route) throw new NotFoundException(`Route ${routeId} not found`);

    const [cached] = await this.db
      .select()
      .from(routePointsOfInterest)
      .where(eq(routePointsOfInterest.routeId, routeId));
    if (cached && Date.now() - cached.fetchedAt.getTime() < CACHE_MAX_AGE_MS) {
      // A list cached before the contract last changed is fetched afresh.
      const points = pointOfInterestListSchema.safeParse(cached.points);
      if (points.success) return points.data;
    }

    let fetch = this.fetching.get(routeId);
    if (!fetch) {
      fetch = this.fetch(routeId, route.geometry.coordinates).finally(() =>
        this.fetching.delete(routeId),
      );
      this.fetching.set(routeId, fetch);
    }
    return fetch;
  }

  /** Asks the provider, keeps what lies within the corridor, and caches it. */
  private async fetch(
    routeId: string,
    line: LonLat[],
  ): Promise<PointOfInterest[]> {
    let found: ProviderPointOfInterest[];
    try {
      found = await this.provider.near(line, POINT_OF_INTEREST_CORRIDOR_M);
    } catch (error) {
      this.logger.warn(`Points of interest failed: ${String(error)}`);
      throw new BadGatewayException(
        'Could not load places along this route. Try again.',
      );
    }

    // The provider is asked for the corridor, but its distances are its own:
    // checked here so the list keeps to the rule whoever answers.
    const points: PointOfInterest[] = found
      .filter(
        ({ position }) =>
          metresFromLine(position, line) <= POINT_OF_INTEREST_CORRIDOR_M,
      )
      .map(({ kind, name, position }) => ({ kind, name, position }));

    await this.db
      .insert(routePointsOfInterest)
      .values({ routeId, points, fetchedAt: new Date() })
      .onConflictDoUpdate({
        target: routePointsOfInterest.routeId,
        set: { points, fetchedAt: new Date() },
      });
    return points;
  }
}
