import type { Route } from '@apex/contracts';

/**
 * Saves a route's GPX file. Fetched rather than linked so it goes through the
 * service worker, which keeps a copy — a GPX downloaded once downloads again
 * offline. Storage is another origin, so this needs its CORS rule allowing the
 * app; without it, the download falls back to a plain link and isn't kept.
 */
export async function downloadGpx(route: Pick<Route, 'name' | 'gpxUrl'>): Promise<void> {
  let response: Response;
  try {
    response = await fetch(route.gpxUrl);
  } catch (error) {
    // Online, a fetch that fails outright is most likely the cross-origin read
    // refused; the link still downloads the file, just without keeping it.
    if (navigator.onLine) {
      window.location.assign(route.gpxUrl);
      return;
    }
    throw error;
  }
  if (!response.ok) throw new Error(`GPX download failed with ${response.status}`);
  saveFile(await response.blob(), gpxFileName(route.name));
}

/** `Chorla Ghat via Jamboti` → `chorla-ghat-via-jamboti.gpx`. */
export function gpxFileName(routeName: string): string {
  const slug = routeName
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  return `${slug || 'route'}.gpx`;
}

function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // The browser has the file once the click's download has started.
  setTimeout(() => URL.revokeObjectURL(url));
}
