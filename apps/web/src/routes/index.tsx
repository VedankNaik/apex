import { useMemo, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { SlidersHorizontalIcon } from 'lucide-react';
import { DEFAULT_NEAR_ME_RADIUS_KM, type BoundingBox, type NearMeRadiusKm } from '@apex/contracts';
import { NearMePanel } from '@/components/NearMePanel';
import { RouteInfoCard } from '@/components/RouteInfoCard';
import { TagFilter } from '@/components/TagFilter';
import { RouteMap } from '@/components/map/RouteMap';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { mapViewFrom, toMapSearch, validateMapSearch, type MapView } from '@/lib/map-view';
import { useNearRoutes, type NearSearch } from '@/lib/use-near-routes';
import { useTagCategories } from '@/lib/use-tag-categories';
import { useVisibleRoutes } from '@/lib/use-visible-routes';

export const Route = createFileRoute('/')({
  validateSearch: validateMapSearch,
  component: MapPage,
});

function MapPage() {
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  // Read once: the map owns its position after it opens, and writes it back below.
  const [initialView] = useState(() => mapViewFrom(search));
  const [bbox, setBbox] = useState<BoundingBox | null>(null);
  const [tagRefs, setTagRefs] = useState<string[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [nearSearch, setNearSearch] = useState<NearSearch | null>(null);
  const [radiusKm, setRadiusKm] = useState<NearMeRadiusKm>(DEFAULT_NEAR_ME_RADIUS_KM);

  const filters = useMemo(() => bbox && { bbox, tagRefs }, [bbox, tagRefs]);
  const visible = useVisibleRoutes(filters);
  const near = useNearRoutes(nearSearch, tagRefs);
  // While searching near me, the map shows just the routes found.
  const { routes, isFetching, isError } = nearSearch
    ? { routes: near.data ?? [], isFetching: near.isFetching, isError: near.isError }
    : visible;
  const selectedRoute = routes.find((route) => route.id === selectedRouteId);
  const nearArea = useMemo(
    () => nearSearch && { center: nearSearch.point, radiusKm: nearSearch.radiusKm },
    [nearSearch],
  );

  const handleViewportChange = (nextBbox: BoundingBox, view: MapView) => {
    setBbox(nextBbox);
    // Replace, not push: panning shouldn't fill the back stack.
    void navigate({ search: toMapSearch(view), replace: true });
  };

  const filterPanel = (
    <div className="flex flex-col gap-6">
      <NearMePanel
        search={nearSearch}
        onSearchChange={setNearSearch}
        results={{
          routes: near.data,
          isError: near.isError,
          retry: () => void near.refetch(),
        }}
        radiusKm={radiusKm}
        onRadiusChange={setRadiusKm}
      />
      <TagFilterPanel selected={tagRefs} onChange={setTagRefs} />
    </div>
  );

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* `z-0` contains Leaflet's own z-indexes, so overlays and the drawer sit above. */}
      <RouteMap
        className="absolute inset-0 z-0"
        routes={routes}
        selectedRouteId={selectedRouteId}
        onSelectRoute={setSelectedRouteId}
        onViewportChange={handleViewportChange}
        initialView={initialView}
        nearArea={nearArea}
      />

      <aside className="absolute top-4 bottom-4 left-4 hidden w-72 flex-col gap-4 overflow-y-auto rounded-xl bg-background/95 p-4 shadow-lg md:flex">
        <h1 className="text-lg font-semibold">Apex</h1>
        {filterPanel}
      </aside>

      <Sheet>
        <SheetTrigger asChild>
          <Button className="absolute top-4 left-4 shadow-lg md:hidden">
            <SlidersHorizontalIcon />
            Filters{tagRefs.length > 0 && ` (${tagRefs.length})`}
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Filter routes</SheetTitle>
            <SheetDescription>Show routes carrying every selected tag.</SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-4">{filterPanel}</div>
        </SheetContent>
      </Sheet>

      {(isFetching || isError) && (
        <p className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-background/95 px-3 py-1 text-xs shadow">
          {isError ? 'Could not load routes' : 'Loading routes…'}
        </p>
      )}

      {selectedRoute && (
        <RouteInfoCard
          route={selectedRoute}
          onClose={() => setSelectedRouteId(null)}
          className="absolute right-4 bottom-4 left-4 md:left-auto md:w-80"
        />
      )}
    </div>
  );
}

function TagFilterPanel({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (selected: string[]) => void;
}) {
  const categories = useTagCategories();

  // Stored tags beat an error: a failed refresh still leaves them usable.
  if (categories.data) {
    return <TagFilter categories={categories.data} selected={selected} onChange={onChange} />;
  }
  if (categories.isError) return <p className="text-sm text-destructive">Could not load tags.</p>;
  return <p className="text-sm text-muted-foreground">Loading tags…</p>;
}
