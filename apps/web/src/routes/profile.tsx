import { createFileRoute, Link, useLocation } from '@tanstack/react-router';
import { UploadIcon } from 'lucide-react';
import type { User } from '@apex/contracts';
import { PendingUploads } from '@/components/PendingUploads';
import { ContributorRoutes } from '@/components/ContributorRoutes';
import { MyRides } from '@/components/MyRides';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { requireSignIn, signInUrl } from '@/lib/auth';
import { useAuth } from '@/lib/use-auth';
import { useContributorRoutes } from '@/lib/use-contributor-routes';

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
        <PendingUploads />
        <MyRides />
        <OwnRoutes user={user} />
      </div>
    </main>
  );
}

function OwnRoutes({ user }: { user: User }) {
  // Shares the list's cached first page, so the count costs no request.
  const total = useContributorRoutes(user.id).data?.pages[0].meta.total;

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
      <ContributorRoutes
        contributorId={user.id}
        noun="your routes"
        empty="You haven't uploaded any routes yet. Share a ride you love and it shows up here."
      />
    </section>
  );
}
