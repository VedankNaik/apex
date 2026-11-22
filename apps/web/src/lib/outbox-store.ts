import { openOutboxCollection } from './outbox';

/**
 * One per app, opened before the app renders, so an item put in the Outbox in
 * an earlier visit is still waiting — and counted — on the first frame.
 */
export const outboxCollection = await openOutboxCollection();
