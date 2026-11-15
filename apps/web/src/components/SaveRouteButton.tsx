import { useLocation } from '@tanstack/react-router';
import { HeartIcon } from 'lucide-react';
import type { Route } from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { signInUrl } from '@/lib/auth';
import { SAVE_OFFLINE_MESSAGE, saveRouteErrorMessage } from '@/lib/saved-routes';
import { useAuth } from '@/lib/use-auth';
import { useOnline } from '@/lib/use-online';
import { useSavedRoutes, useToggleSaved } from '@/lib/use-saved-routes';

/**
 * The heart that saves a route to the signed-in Member's list, and un-saves it
 * on a second tap. An anonymous rider is taken to sign in; offline it's
 * disabled, with the reason beside it.
 */
export function SaveRouteButton({ route }: { route: Route }) {
  const { user, isPending: authPending } = useAuth();
  const online = useOnline();
  const saved = useSavedRoutes();
  const toggle = useToggleSaved(route);
  const location = useLocation();

  if (authPending) return null;

  if (!user) {
    return (
      <Button asChild variant="ghost" size="sm" className="self-start">
        <a href={signInUrl(location.href)} aria-label="Sign in to save this route">
          <HeartIcon />
          Save
        </a>
      </Button>
    );
  }

  const isSaved = saved.data?.some((r) => r.id === route.id) ?? false;
  const disabled = !online || saved.isPending || toggle.isPending;

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        variant="ghost"
        size="sm"
        disabled={disabled}
        aria-pressed={isSaved}
        aria-label={isSaved ? 'Remove from saved routes' : 'Save route'}
        onClick={() => toggle.mutate(!isSaved)}
      >
        <HeartIcon className={isSaved ? 'fill-current text-destructive' : undefined} />
        {isSaved ? 'Saved' : 'Save'}
      </Button>
      {!online && <p className="text-xs text-muted-foreground">{SAVE_OFFLINE_MESSAGE}</p>}
      {toggle.isError && online && (
        <p role="alert" className="text-xs text-destructive">
          {saveRouteErrorMessage()}
        </p>
      )}
    </div>
  );
}
