import { useLiveQuery } from '@tanstack/react-db';
import type { PendingUpload } from './pending-uploads';
import { pendingUploadsCollection } from './pending-uploads-store';

/** The Pending uploads on this device, oldest first. */
export function usePendingUploads(): PendingUpload[] {
  const { data } = useLiveQuery((q) =>
    q.from({ upload: pendingUploadsCollection }).orderBy(({ upload }) => upload.createdAt),
  );
  return data;
}
