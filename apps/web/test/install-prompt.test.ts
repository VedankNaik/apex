import { describe, expect, it, vi } from 'vitest';
import { watchInstallPrompt } from '@/lib/install-prompt';

/** What Chrome and Edge fire when the app meets their install criteria. */
function beforeInstallPrompt() {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn(async () => {});
  return Object.assign(event, {
    prompt,
    userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
  });
}

describe('install prompt', () => {
  it('cannot install until the browser offers it', () => {
    const installPrompt = watchInstallPrompt(new EventTarget());

    expect(installPrompt.canInstall()).toBe(false);
  });

  it('can install once the browser offers it, in place of its own banner', () => {
    const target = new EventTarget();
    const installPrompt = watchInstallPrompt(target);
    const event = beforeInstallPrompt();

    target.dispatchEvent(event);

    expect(installPrompt.canInstall()).toBe(true);
    expect(event.defaultPrevented).toBe(true);
  });

  it("shows the browser's prompt once when installing", async () => {
    const target = new EventTarget();
    const installPrompt = watchInstallPrompt(target);
    const onChange = vi.fn();
    installPrompt.subscribe(onChange);
    const event = beforeInstallPrompt();
    target.dispatchEvent(event);

    await installPrompt.install();

    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(installPrompt.canInstall()).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('cannot install once the app is installed', () => {
    const target = new EventTarget();
    const installPrompt = watchInstallPrompt(target);
    target.dispatchEvent(beforeInstallPrompt());

    target.dispatchEvent(new Event('appinstalled'));

    expect(installPrompt.canInstall()).toBe(false);
  });
});
