import { Link } from '@tanstack/react-router';
import { CloudUploadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { signInUrl } from '@/lib/auth';
import { usePendingUploads } from '@/lib/use-pending-uploads';

/** "N routes waiting" in the bar while routes are queued; where they are seen, edited or discarded. */
export function PendingUploadsIndicator() {
  const uploads = usePendingUploads();
  if (uploads.length === 0) return null;

  const label = `${uploads.length} ${uploads.length === 1 ? 'route' : 'routes'} waiting`;
  const needsSignIn = uploads.some((upload) => upload.status === 'needs-sign-in');

  return (
    <Button asChild variant="outline" size="sm">
      {needsSignIn ? (
        // A full page load to the API, which sends the rider back to the queue once signed in.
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
