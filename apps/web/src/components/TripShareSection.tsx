import { useState } from 'react';
import { CheckIcon, CopyIcon, Link2Icon, Link2OffIcon } from 'lucide-react';
import type { Trip } from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { tripErrorMessage, tripShareUrl, useShareTrip, useUnshareTrip } from '@/lib/use-trips';

/**
 * The owner's share link for a Trip: turn it on, copy it, or turn it off.
 * Turning it off and on again makes a new link, so an old one stays dead.
 */
export function TripShareSection({ trip, online }: { trip: Trip; online: boolean }) {
  const share = useShareTrip(trip.id);
  const unshare = useUnshareTrip(trip.id);
  const [copied, setCopied] = useState(false);
  const pending = share.isPending || unshare.isPending;
  const error = share.error ?? unshare.error;
  const url = trip.shareToken ? tripShareUrl(trip.shareToken) : null;

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // No clipboard (an older browser, or permission refused): the link is in the box to copy by hand.
    }
  };

  return (
    <section className="flex flex-col gap-2">
      {url ? (
        <>
          <p className="text-sm text-muted-foreground">
            Anyone with this link can see the plan without signing in, and copy it into their own
            trips.
          </p>
          <div className="flex flex-wrap gap-2">
            <Input
              aria-label="Share link"
              readOnly
              value={url}
              className="min-w-0 flex-1"
              onFocus={(event) => event.target.select()}
            />
            <Button variant="outline" onClick={() => void copy(url)}>
              {copied ? <CheckIcon /> : <CopyIcon />}
              {copied ? 'Copied' : 'Copy link'}
            </Button>
            <Button
              variant="ghost"
              disabled={!online || pending}
              onClick={() => {
                setCopied(false);
                unshare.mutate();
              }}
            >
              <Link2OffIcon />
              Turn off link
            </Button>
          </div>
        </>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          disabled={!online || pending}
          onClick={() => share.mutate()}
        >
          <Link2Icon />
          Share trip
        </Button>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {tripErrorMessage(error)}
        </p>
      )}
    </section>
  );
}
