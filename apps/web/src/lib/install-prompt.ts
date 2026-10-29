/** Chrome and Edge's offer to install the app; not in TypeScript's DOM types. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

/**
 * Tracks whether the browser will install Apex, so the app can offer it with
 * its own button rather than the browser's banner. Only Chromium browsers
 * offer it; elsewhere `canInstall` stays false.
 */
export function watchInstallPrompt(target: EventTarget) {
  let offer: BeforeInstallPromptEvent | null = null;
  const listeners = new Set<() => void>();
  const setOffer = (next: BeforeInstallPromptEvent | null) => {
    offer = next;
    for (const listener of listeners) listener();
  };

  target.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    setOffer(event as BeforeInstallPromptEvent);
  });
  target.addEventListener('appinstalled', () => setOffer(null));

  return {
    canInstall: () => offer !== null,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Shows the browser's install prompt. An offer prompts only once. */
    async install() {
      const shown = offer;
      setOffer(null);
      await shown?.prompt();
    },
  };
}

export type InstallPrompt = ReturnType<typeof watchInstallPrompt>;
