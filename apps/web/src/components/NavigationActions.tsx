import { useMemo } from 'react';
import { MapIcon, NavigationIcon } from 'lucide-react';
import type { Route } from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { googleMapsDirections } from '@/lib/navigation-links';
import { useOpenGpxInApp } from '@/lib/use-download-gpx';

export interface NavigationActionsProps {
  route: Pick<Route, 'name' | 'gpxUrl' | 'geometry'>;
  size?: 'default' | 'sm';
}

/**
 * Takes a route to a navigation app: Google Maps through a directions link
 * built from its line, or the exact GPX to OsmAnd or any other GPX app.
 */
export function NavigationActions({ route, size = 'default' }: NavigationActionsProps) {
  const directions = useMemo(() => googleMapsDirections(route.geometry), [route.geometry]);
  const openGpx = useOpenGpxInApp(route);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size={size}>
          <a href={directions.url} target="_blank" rel="noreferrer">
            <NavigationIcon />
            Open in Google Maps
          </a>
        </Button>
        <Button
          variant="outline"
          size={size}
          disabled={openGpx.isPending}
          onClick={() => openGpx.mutate()}
        >
          <MapIcon />
          {openGpx.isError ? 'Could not open — retry' : 'Open in a GPX app'}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {directions.approximate
          ? 'Google Maps follows the route approximately, through a few points along it. For the exact path, open the GPX in OsmAnd or another GPX app.'
          : 'For OsmAnd or another GPX app, open the GPX file.'}
      </p>
    </div>
  );
}
