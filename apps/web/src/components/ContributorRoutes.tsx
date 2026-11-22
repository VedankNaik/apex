import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { Route as ApexRoute } from '@apex/contracts';
import { LatestReportBadge } from '@/components/LatestReportBadge';
import { RatingBadge } from '@/components/RatingBadge';
import { RiddenBadge } from '@/components/RiddenBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useContributorRoutes } from '@/lib/use-contributor-routes';

/** Tags arrive in taxonomy order (road type, surface, scenery…), so the first few lead. */
const KEY_TAG_COUNT = 3;

export interface ContributorRoutesProps {
  contributorId: string;
  /** Shown when the contributor has no live routes. */
  empty: ReactNode;
  /** What the loading and error messages call the list, e.g. "your routes". */
  noun: string;
}

/** A contributor's live routes, newest first, a page at a time. */
export function ContributorRoutes({ contributorId, empty, noun }: ContributorRoutesProps) {
  const routes = useContributorRoutes(contributorId);

  if (routes.isPending) {
    return <p className="text-sm text-muted-foreground">Loading {noun}…</p>;
  }
  if (routes.isError) {
    return (
      <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
        <p>Could not load {noun}.</p>
        <Button variant="outline" size="sm" onClick={() => void routes.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (routes.data.pages[0].meta.total === 0) {
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {routes.data.pages.flatMap((page) =>
          page.data.map((route) => (
            <li key={route.id}>
              <RouteListItem route={route} />
            </li>
          )),
        )}
      </ul>
      {routes.hasNextPage && (
        <Button
          variant="outline"
          className="self-center"
          disabled={routes.isFetchingNextPage}
          onClick={() => void routes.fetchNextPage()}
        >
          {routes.isFetchingNextPage ? 'Loading…' : 'Show more'}
        </Button>
      )}
    </>
  );
}

const uploadedOn = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' });

function RouteListItem({ route }: { route: ApexRoute }) {
  return (
    <Link
      to="/routes/$id"
      params={{ id: route.id }}
      className="flex flex-col gap-2 rounded-xl border p-4 transition-colors hover:bg-muted"
    >
      <span className="font-medium">{route.name}</span>
      <span className="text-sm text-muted-foreground">
        {route.distanceKm.toFixed(1)} km · uploaded {uploadedOn.format(new Date(route.createdAt))}
      </span>
      <span className="flex flex-wrap items-center gap-x-3">
        <RatingBadge rating={route.rating} />
        <RiddenBadge count={route.riddenCount} />
        <LatestReportBadge date={route.latestReportDate} />
      </span>
      {route.tags.length > 0 && (
        <span className="flex flex-wrap gap-1.5">
          {route.tags.slice(0, KEY_TAG_COUNT).map((tag) => (
            <Badge key={tag.id} variant="secondary">
              {tag.label}
            </Badge>
          ))}
        </span>
      )}
    </Link>
  );
}
