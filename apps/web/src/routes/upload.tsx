import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/upload')({
  component: Upload,
});

// The upload form lands in its own ticket.
function Upload() {
  return <p className="p-6 text-sm text-muted-foreground">Upload a route</p>;
}
