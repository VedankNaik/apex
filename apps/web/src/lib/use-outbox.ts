import { useLiveQuery } from '@tanstack/react-db';
import type { OutboxItem } from './outbox';
import { outboxCollection } from './outbox-store';

/** Everything in the Outbox on this device, oldest first. */
export function useOutbox(): OutboxItem[] {
  const { data } = useLiveQuery((q) =>
    q.from({ item: outboxCollection }).orderBy(({ item }) => item.createdAt),
  );
  return data;
}
