import { openTagCategoriesCollection } from './tag-categories-collection';

/**
 * One per app, opened before the app renders, so the tag filters are there on
 * the first frame — offline too.
 */
export const tagCategoriesCollection = await openTagCategoriesCollection();
