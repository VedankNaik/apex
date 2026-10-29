import { useSyncExternalStore } from 'react';
import { watchInstallPrompt } from './install-prompt';

/** Watching from load: the browser can make its offer before React renders. */
const installPrompt = watchInstallPrompt(window);

/** Whether Apex can be installed right now, and the way to do it. */
export function useInstallPrompt() {
  const canInstall = useSyncExternalStore(installPrompt.subscribe, installPrompt.canInstall);
  return { canInstall, install: installPrompt.install };
}
