import { useLiveQuery } from '@tanstack/react-db';
import type { OutboxItem } from './outbox';
import { outboxCollection } from './outbox-store';
import type { PendingUpload } from './pending-uploads';

/** Everything in the Outbox on this device, oldest first. */
export function useOutbox(): OutboxItem[] {
  const { data } = useLiveQuery((q) =>
    q.from({ item: outboxCollection }).orderBy(({ item }) => item.createdAt),
  );
  return data;
}

/** The Pending uploads in the Outbox, oldest first. */
export function usePendingUploads(): PendingUpload[] {
  return useOutbox().filter((item) => item.kind === 'pending-upload');
}
