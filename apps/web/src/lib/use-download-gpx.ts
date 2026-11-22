import { useMutation } from '@tanstack/react-query';
import { downloadGpx, openGpxInApp, type GpxRoute } from './download-gpx';

/** Saves a route's GPX file, kept for downloading again offline. */
export function useDownloadGpx(route: GpxRoute) {
  return useMutation({ mutationFn: () => downloadGpx(route) });
}

/** Hands a route's GPX file to a navigation app, or downloads it where it can't. */
export function useOpenGpxInApp(route: GpxRoute) {
  return useMutation({ mutationFn: () => openGpxInApp(route) });
}
