import { useMutation } from '@tanstack/react-query';
import type { Route } from '@apex/contracts';
import { downloadGpx, openGpxInApp } from './download-gpx';

/** Saves a route's GPX file, kept for downloading again offline. */
export function useDownloadGpx(route: Pick<Route, 'name' | 'gpxUrl'>) {
  return useMutation({ mutationFn: () => downloadGpx(route) });
}

/** Hands a route's GPX file to a navigation app, or downloads it where it can't. */
export function useOpenGpxInApp(route: Pick<Route, 'name' | 'gpxUrl'>) {
  return useMutation({ mutationFn: () => openGpxInApp(route) });
}
