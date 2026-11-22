import { Link } from '@tanstack/react-router';
import { XIcon } from 'lucide-react';
import type { Route } from '@apex/contracts';
import { LatestReportBadge } from '@/components/LatestReportBadge';
import { RatingBadge } from '@/components/RatingBadge';
import { RiddenBadge } from '@/components/RiddenBadge';
import { SaveRouteButton } from '@/components/SaveRouteButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/** Tags arrive in taxonomy order (road type, surface, scenery…), so the first few lead. */
const KEY_TAG_COUNT = 4;

export interface RouteInfoCardProps {
  route: Route;
  onClose: () => void;
  className?: string;
}

/** The brief card a tapped route opens: name, distance and its leading tags. */
export function RouteInfoCard({ route, onClose, className }: RouteInfoCardProps) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>
          <Link to="/routes/$id" params={{ id: route.id }} className="hover:underline">
            {route.name}
          </Link>
        </CardTitle>
        <CardAction>
          <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
            <XIcon />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          <span>{route.distanceKm.toFixed(1)} km</span>
          <RatingBadge rating={route.rating} />
          <RiddenBadge count={route.riddenCount} />
          <LatestReportBadge date={route.latestReportDate} />
        </p>
        {route.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {route.tags.slice(0, KEY_TAG_COUNT).map((tag) => (
              <Badge key={tag.id} variant="secondary">
                {tag.label}
              </Badge>
            ))}
          </div>
        )}
        <SaveRouteButton route={route} />
      </CardContent>
    </Card>
  );
}
