import { useState } from 'react';
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/router-devtools';
import type { QueryClient } from '@tanstack/react-query';
import { XIcon } from 'lucide-react';
import { AppNav } from '@/components/AppNav';
import { NotFound } from '@/components/NotFound';
import { Button } from '@/components/ui/button';

export interface RouterContext {
  queryClient: QueryClient;
  /** The page loaded is where the API sent the rider after a failed Google sign-in. */
  signInFailed: boolean;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: () => (
    <NotFound title="Page not found" message="There's nothing at this address." />
  ),
});

function RootLayout() {
  const { signInFailed } = Route.useRouteContext();
  const [showSignInFailed, setShowSignInFailed] = useState(signInFailed);

  return (
    <div className="flex h-full flex-col">
      <AppNav />
      {showSignInFailed && (
        <div
          role="alert"
          className="flex shrink-0 items-center justify-between gap-2 bg-destructive/10 px-4 py-2 text-sm text-destructive"
        >
          Sign-in with Google didn't complete. Try again from the Sign in button.
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Dismiss"
            onClick={() => setShowSignInFailed(false)}
          >
            <XIcon />
          </Button>
        </div>
      )}
      <div className="min-h-0 flex-1">
        <Outlet />
      </div>
      {import.meta.env.DEV && <TanStackRouterDevtools />}
    </div>
  );
}
