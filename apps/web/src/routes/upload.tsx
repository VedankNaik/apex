import { createFileRoute } from '@tanstack/react-router';
import { requireSignIn } from '@/lib/auth';

export const Route = createFileRoute('/upload')({
  beforeLoad: ({ context, location }) => requireSignIn(context.queryClient, location.href),
  component: Upload,
});

// The upload form lands in its own ticket.
function Upload() {
  return <p className="p-6 text-sm text-muted-foreground">Upload a route</p>;
}
