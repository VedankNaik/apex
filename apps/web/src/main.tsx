import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createRouter } from '@tanstack/react-router';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { registerSW } from 'virtual:pwa-register';
import { routeTree } from './routeTree.gen';
import { failedSignInLanding } from './lib/auth';
import { initSentry } from './lib/sentry';
import { initPostHog } from './lib/posthog';
import { startPendingUploadSync } from './lib/sync-pending-uploads';
import './index.css';

// Observability
initSentry();
initPostHog();

// The service worker caches the app shell, map tiles and downloaded GPX files
// (ADR-0006). A new deploy's worker takes over on its own.
registerSW({ immediate: true });

// TanStack Query assumes it starts online. Opened offline, it would retry and
// then report errors over the routes the collection already shows; told the
// truth, it pauses its fetches until the network is back.
onlineManager.setOnline(navigator.onLine);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 1000 * 60 * 5 }, // 5 min
  },
});

// Publish routes queued while offline, now and whenever the browser is back online.
startPendingUploadSync(queryClient);

// Drop the API's failed-sign-in flag before the router reads the URL; the
// notice it stands for is shown once, not on every refresh.
const failedLanding = failedSignInLanding(window.location.href);
if (failedLanding) window.history.replaceState(window.history.state, '', failedLanding);

const router = createRouter({
  routeTree,
  context: { queryClient, signInFailed: failedLanding !== null },
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
