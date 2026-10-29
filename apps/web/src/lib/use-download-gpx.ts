import { useMutation } from '@tanstack/react-query';
import type { Route } from '@apex/contracts';
import { downloadGpx } from './download-gpx';

/** Saves a route's GPX file, kept for downloading again offline. */
export function useDownloadGpx(route: Pick<Route, 'name' | 'gpxUrl'>) {
  return useMutation({ mutationFn: () => downloadGpx(route) });
}
