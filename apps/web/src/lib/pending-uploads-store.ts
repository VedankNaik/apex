import { openPendingUploadsCollection } from './pending-uploads';

/**
 * One per app, opened before the app renders, so a route queued in an earlier
 * visit is still waiting — and counted — on the first frame.
 */
export const pendingUploadsCollection = await openPendingUploadsCollection();
