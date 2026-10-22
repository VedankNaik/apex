import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/routes/$id')({
  component: RouteDetail,
});

// Route detail lands in its own ticket; the file exists so links to it resolve.
function RouteDetail() {
  const { id } = Route.useParams();
  return <p className="p-6 text-sm text-muted-foreground">Route {id}</p>;
}
