import { createFileRoute, Link } from '@tanstack/react-router';
import { RatingBadge } from '@/components/RatingBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { requireSignIn } from '@/lib/auth';
import { useSavedRoutes } from '@/lib/use-saved-routes';

/** Tags arrive in taxonomy order, so the first few lead. */
const KEY_TAG_COUNT = 3;

export const Route = createFileRoute('/saved')({
  beforeLoad: ({ context, location }) => requireSignIn(context.queryClient, location.href),
  component: SavedRoutesPage,
});

function SavedRoutesPage() {
  const saved = useSavedRoutes();

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 md:p-6">
        <h1 className="text-2xl font-semibold">Saved routes</h1>
        {saved.isPending && <p className="text-sm text-muted-foreground">Loading saved routes…</p>}
        {saved.isError && (
          <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
            <p>Could not load your saved routes.</p>
            <Button variant="outline" size="sm" onClick={() => void saved.refetch()}>
              Try again
            </Button>
          </div>
        )}
        {saved.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">
            You haven't saved any routes yet. Tap the heart on a route to find it here later.
          </p>
        )}
        {saved.data && saved.data.length > 0 && (
          <ul className="flex flex-col gap-3">
            {saved.data.map((route) => (
              <li key={route.id}>
                <Link
                  to="/routes/$id"
                  params={{ id: route.id }}
                  className="flex flex-col gap-2 rounded-xl border p-4 transition-colors hover:bg-muted"
                >
                  <span className="font-medium">{route.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {route.distanceKm.toFixed(1)} km · shared by {route.contributor.name}
                  </span>
                  <RatingBadge rating={route.rating} />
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
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
