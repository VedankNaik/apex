import { useMemo, useState } from 'react';
import { createFileRoute, Link, useCanGoBack, useRouter } from '@tanstack/react-router';
import { ArrowLeftIcon, DownloadIcon, Trash2Icon } from 'lucide-react';
import type { Route as ApexRoute, PointOfInterestKind, RouteTag } from '@apex/contracts';
import { AddToTripSection } from '@/components/AddToTripSection';
import { ElevationChart } from '@/components/ElevationChart';
import { NotFound } from '@/components/NotFound';
import { LatestReportBadge } from '@/components/LatestReportBadge';
import { RatingBadge } from '@/components/RatingBadge';
import { LogRideSection } from '@/components/LogRideSection';
import { NavigationActions } from '@/components/NavigationActions';
import { PointsOfInterestToggles } from '@/components/PointsOfInterestToggles';
import { ReviewsSection } from '@/components/ReviewsSection';
import { RideReportsSection } from '@/components/RideReportsSection';
import { RiddenBadge } from '@/components/RiddenBadge';
import { RoutePreviewMap } from '@/components/map/RoutePreviewMap';
import { Badge } from '@/components/ui/badge';
import { SaveRouteButton } from '@/components/SaveRouteButton';
import { WeatherSection } from '@/components/WeatherSection';
import { Button } from '@/components/ui/button';
import { elevationProfile } from '@/lib/elevation-profile';
import { groupTagsByCategory } from '@/lib/group-tags';
import { useAuth } from '@/lib/use-auth';
import { useDeleteRoute } from '@/lib/use-delete-route';
import { usePointsOfInterest } from '@/lib/use-points-of-interest';
import { useDownloadGpx } from '@/lib/use-download-gpx';
import { useRoute } from '@/lib/use-route';
import { useTagCategories } from '@/lib/use-tag-categories';

export const Route = createFileRoute('/routes/$id')({
  component: RouteDetailPage,
});

function RouteDetailPage() {
  const { id } = Route.useParams();
  const route = useRoute(id);

  if (route.notFound) {
    return (
      <NotFound title="Route not found" message="It may have been deleted, or the link is wrong." />
    );
  }
  if (route.data) return <RouteDetail route={route.data} />;

  return (
    <main className="flex h-full flex-col items-center justify-center gap-3 p-6 text-sm text-muted-foreground">
      {route.isError ? (
        <>
          <p>Could not load this route.</p>
          <Button variant="outline" size="sm" onClick={() => void route.refetch()}>
            Try again
          </Button>
        </>
      ) : (
        <p>Loading route…</p>
      )}
    </main>
  );
}

function RouteDetail({ route }: { route: ApexRoute }) {
  const profile = useMemo(
    () => elevationProfile(route.geometry, route.elevationsM),
    [route.geometry, route.elevationsM],
  );
  const places = usePointsOfInterest(route.id);
  const [hiddenKinds, setHiddenKinds] = useState<ReadonlySet<PointOfInterestKind>>(new Set());
  const shownPlaces = useMemo(
    () => places.data?.filter((place) => !hiddenKinds.has(place.kind)),
    [places.data, hiddenKinds],
  );
  const toggleKind = (kind: PointOfInterestKind, shown: boolean) =>
    setHiddenKinds((hidden) => {
      const next = new Set(hidden);
      if (shown) next.delete(kind);
      else next.add(kind);
      return next;
    });

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
        <header className="flex flex-col gap-2">
          <BackButton />
          <h1 className="text-2xl font-semibold">{route.name}</h1>
          <p className="text-sm text-muted-foreground">
            Shared by{' '}
            <Link
              to="/contributors/$id"
              params={{ id: route.contributor.id }}
              className="underline underline-offset-2 hover:text-foreground"
            >
              {route.contributor.name}
            </Link>
          </p>
          <p className="flex flex-wrap items-center gap-x-3">
            <RatingBadge rating={route.rating} />
            <RiddenBadge count={route.riddenCount} />
            <LatestReportBadge date={route.latestReportDate} />
          </p>
        </header>

        <dl className="grid grid-cols-2 gap-3">
          <Stat label="Distance" value={`${route.distanceKm.toFixed(1)} km`} />
          <Stat label="Elevation gain" value={`${route.elevationGainM} m`} />
        </dl>

        <div className="flex flex-col gap-2">
          <RoutePreviewMap
            geometry={route.geometry}
            pointsOfInterest={shownPlaces}
            className="z-0 h-64 rounded-xl md:h-80"
          />
          <PointsOfInterestToggles
            places={places.data}
            isError={places.isError}
            onRetry={() => void places.refetch()}
            hidden={hiddenKinds}
            onToggle={toggleKind}
          />
        </div>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Elevation profile</h2>
          {profile ? (
            <ElevationChart profile={profile} />
          ) : (
            <p className="text-sm text-muted-foreground">
              This route was recorded without elevation.
            </p>
          )}
        </section>

        {route.description && <p className="text-sm whitespace-pre-line">{route.description}</p>}

        {route.tags.length > 0 && <RouteTags tags={route.tags} />}

        <div className="flex flex-wrap items-start gap-2">
          <DownloadGpxButton route={route} />
          <SaveRouteButton route={route} />
        </div>

        <WeatherSection route={route} />

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Navigate</h2>
          <NavigationActions route={route} />
        </section>

        <AddToTripSection route={route} />

        <LogRideSection route={route} />

        <RideReportsSection routeId={route.id} />

        <ReviewsSection route={route} />

        <DeleteRouteSection route={route} />
      </div>
    </main>
  );
}

/** Saves the GPX file, kept so it downloads again offline. */
function DownloadGpxButton({ route }: { route: ApexRoute }) {
  const download = useDownloadGpx(route);

  return (
    <Button
      size="lg"
      className="self-start"
      disabled={download.isPending}
      onClick={() => download.mutate()}
    >
      <DownloadIcon />
      {download.isError ? 'Download failed — retry' : 'Download GPX'}
    </Button>
  );
}

/** Lets the route's contributor delete it, once they've confirmed. Hidden from everyone else. */
function DeleteRouteSection({ route }: { route: ApexRoute }) {
  const { user } = useAuth();
  const remove = useDeleteRoute(route);
  const [confirming, setConfirming] = useState(false);

  if (user?.id !== route.contributor.id) return null;

  return (
    <section className="flex flex-col gap-2 border-t pt-6">
      {confirming ? (
        <>
          <p className="text-sm">
            Delete this route? It's removed from the map and your profile, and can't be brought back
            from the app.
          </p>
          <div className="flex gap-2">
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
            >
              <Trash2Icon />
              {remove.isPending ? 'Deleting…' : 'Delete route'}
            </Button>
            <Button
              variant="outline"
              disabled={remove.isPending}
              onClick={() => {
                setConfirming(false);
                remove.reset();
              }}
            >
              Cancel
            </Button>
          </div>
        </>
      ) : (
        <Button variant="destructive" className="self-start" onClick={() => setConfirming(true)}>
          <Trash2Icon />
          Delete route
        </Button>
      )}
      {remove.isError && (
        <p role="alert" className="text-sm text-destructive">
          {remove.error.message}
        </p>
      )}
    </section>
  );
}

/** Back to wherever the rider came from — the map, at the view they left. */
function BackButton() {
  const router = useRouter();
  const canGoBack = useCanGoBack();

  // Opened from a shared link there's nowhere to go back to, so open the map.
  if (!canGoBack) {
    return (
      <Button asChild variant="ghost" size="sm" className="-ml-2 self-start">
        <Link to="/">
          <ArrowLeftIcon />
          Map
        </Link>
      </Button>
    );
  }
  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-2 self-start"
      onClick={() => router.history.back()}
    >
      <ArrowLeftIcon />
      Back
    </Button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/**
 * Tags grouped under their category names. Until the taxonomy has loaded, or if
 * it fails to, they show as one ungrouped row rather than not at all.
 */
function RouteTags({ tags }: { tags: RouteTag[] }) {
  const categories = useTagCategories();

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Tags</h2>
      {categories.data ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {groupTagsByCategory(tags, categories.data).map((group) => (
            <div key={group.categoryId} className="flex flex-col gap-2">
              <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {group.name}
              </h3>
              <TagBadges tags={group.tags} />
            </div>
          ))}
        </div>
      ) : (
        <TagBadges tags={tags} />
      )}
    </section>
  );
}

function TagBadges({ tags }: { tags: RouteTag[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <Badge key={tag.id} variant="secondary">
          {tag.label}
        </Badge>
      ))}
    </div>
  );
}
