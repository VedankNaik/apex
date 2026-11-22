import type { Route } from '@apex/contracts';

export type GpxRoute = Pick<Route, 'name' | 'gpxUrl'>;

/**
 * Saves a route's GPX file. Fetched rather than linked so it goes through the
 * service worker, which keeps a copy — a GPX downloaded once downloads again
 * offline. Storage is another origin, so this needs its CORS rule allowing the
 * app; without it, the download falls back to a plain link and isn't kept.
 */
export async function downloadGpx(route: GpxRoute): Promise<void> {
  const blob = await fetchGpx(route);
  if (blob) saveFile(blob, gpxFileName(route.name));
}

/**
 * Hands a route's exact GPX to a navigation app such as OsmAnd. Where the
 * browser can share the file, the share sheet lists the apps that open it;
 * elsewhere it downloads, to be opened from there.
 */
export async function openGpxInApp(route: GpxRoute): Promise<void> {
  const blob = await fetchGpx(route);
  if (!blob) return;
  const file = new File([blob], gpxFileName(route.name), { type: 'application/gpx+xml' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: route.name });
    } catch (error) {
      // Closing the share sheet is the rider changing their mind, not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
    }
    return;
  }
  saveFile(file, file.name);
}

/** `Chorla Ghat via Jamboti` → `chorla-ghat-via-jamboti.gpx`. */
export function gpxFileName(routeName: string): string {
  const slug = routeName
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  return `${slug || 'route'}.gpx`;
}

/** The GPX file's contents, or null once it has been handed to a plain link instead. */
async function fetchGpx(route: GpxRoute): Promise<Blob | null> {
  let response: Response;
  try {
    response = await fetch(route.gpxUrl);
  } catch (error) {
    // Online, a fetch that fails outright is most likely the cross-origin read
    // refused; the link still downloads the file, just without keeping it.
    if (navigator.onLine) {
      window.location.assign(route.gpxUrl);
      return null;
    }
    throw error;
  }
  if (!response.ok) throw new Error(`GPX download failed with ${response.status}`);
  return response.blob();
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
