import { Link } from '@tanstack/react-router';
import { CloudUploadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { signInUrl } from '@/lib/auth';
import { outboxLabel } from '@/lib/outbox';
import { useOutbox } from '@/lib/use-outbox';

/** "N waiting" in the bar while the Outbox holds anything; where its items are seen, edited or discarded. */
export function OutboxIndicator() {
  const items = useOutbox();
  if (items.length === 0) return null;

  const label = outboxLabel(items);
  const needsSignIn = items.some((item) => item.status === 'needs-sign-in');

  return (
    <Button asChild variant="outline" size="sm">
      {needsSignIn ? (
        // A full page load to the API, which sends the rider back to the Outbox once signed in.
        <a href={signInUrl('/profile')}>
          <CloudUploadIcon />
          {label} · Sign in to publish
        </a>
      ) : (
        <Link to="/profile">
          <CloudUploadIcon />
          {label}
        </Link>
      )}
    </Button>
  );
}
