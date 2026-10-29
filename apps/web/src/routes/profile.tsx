import { createFileRoute, Link, useLocation } from '@tanstack/react-router';
import { UploadIcon } from 'lucide-react';
import type { Route as ApexRoute, User } from '@apex/contracts';
import { UserAvatar } from '@/components/UserAvatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { requireSignIn, signInUrl } from '@/lib/auth';
import { useAuth } from '@/lib/use-auth';
import { useContributorRoutes } from '@/lib/use-contributor-routes';

/** Tags arrive in taxonomy order (road type, surface, scenery…), so the first few lead. */
const KEY_TAG_COUNT = 3;

export const Route = createFileRoute('/profile')({
  beforeLoad: ({ context, location }) => requireSignIn(context.queryClient, location.href),
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = useAuth();
  const location = useLocation();

  // The session ran out while the page was open.
  if (!user) {
    return (
      <main className="flex h-full flex-col items-center justify-center gap-3 p-6 text-sm text-muted-foreground">
        <p>You've been signed out.</p>
        <Button asChild size="sm">
          <a href={signInUrl(location.href)}>Sign in again</a>
        </Button>
      </main>
    );
  }

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
        <header className="flex items-center gap-4">
          <UserAvatar user={user} className="size-14 text-lg" />
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate text-2xl font-semibold">{user.name}</h1>
            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
          </div>
        </header>
        <ContributedRoutes user={user} />
      </div>
    </main>
  );
}

function ContributedRoutes({ user }: { user: User }) {
  const routes = useContributorRoutes(user.id);
  const total = routes.data?.pages[0].meta.total;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          Your routes{total !== undefined && total > 0 && ` (${total})`}
        </h2>
        <Button asChild size="sm">
          <Link to="/upload">
            <UploadIcon />
            Upload a route
          </Link>
        </Button>
      </div>

      {routes.isPending ? (
        <p className="text-sm text-muted-foreground">Loading your routes…</p>
      ) : routes.isError ? (
        <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
          <p>Could not load your routes.</p>
          <Button variant="outline" size="sm" onClick={() => void routes.refetch()}>
            Try again
          </Button>
        </div>
      ) : total === 0 ? (
        <p className="text-sm text-muted-foreground">
          You haven't uploaded any routes yet. Share a ride you love and it shows up here.
        </p>
      ) : (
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
      )}
    </section>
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
