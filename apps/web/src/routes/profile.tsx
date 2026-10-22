import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/profile')({
  component: Profile,
});

// The profile page lands in its own ticket.
function Profile() {
  return <p className="p-6 text-sm text-muted-foreground">Your routes</p>;
}
