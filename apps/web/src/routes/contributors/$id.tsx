import { createFileRoute } from '@tanstack/react-router';
import type { ContributorProfile } from '@apex/contracts';
import { ContributorRoutes } from '@/components/ContributorRoutes';
import { NotFound } from '@/components/NotFound';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { useContributor } from '@/lib/use-contributor';

export const Route = createFileRoute('/contributors/$id')({
  component: ContributorPage,
});

function ContributorPage() {
  const { id } = Route.useParams();
  const contributor = useContributor(id);

  if (contributor.notFound) {
    return (
      <NotFound title="Contributor not found" message="They may not exist, or the link is wrong." />
    );
  }
  if (contributor.data) return <Contributor contributor={contributor.data} />;

  return (
    <main className="flex h-full flex-col items-center justify-center gap-3 p-6 text-sm text-muted-foreground">
      {contributor.isError ? (
        <>
          <p>Could not load this contributor.</p>
          <Button variant="outline" size="sm" onClick={() => void contributor.refetch()}>
            Try again
          </Button>
        </>
      ) : (
        <p>Loading contributor…</p>
      )}
    </main>
  );
}

function Contributor({ contributor }: { contributor: ContributorProfile }) {
  const { routeCount } = contributor;

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
        <header className="flex items-center gap-4">
          <UserAvatar user={contributor} className="size-14 text-lg" />
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate text-2xl font-semibold">{contributor.name}</h1>
            <p className="text-sm text-muted-foreground">
              {routeCount} {routeCount === 1 ? 'route' : 'routes'}
            </p>
          </div>
        </header>
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Routes</h2>
          <ContributorRoutes
            contributorId={contributor.id}
            noun="routes"
            empty={`${contributor.name} has no routes yet.`}
          />
        </section>
      </div>
    </main>
  );
}
