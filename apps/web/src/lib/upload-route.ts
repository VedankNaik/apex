import { errorBodySchema, type TagCategory } from '@apex/contracts';
import { categorySlug } from './routes-query';

/** What the upload form submits, once a GPX file is picked. */
export interface UploadRouteValues {
  gpx: File;
  name: string;
  description: string;
  /** `category-slug/value-slug` refs. */
  tags: string[];
}

/**
 * The categories a contributor has yet to tag, in taxonomy order. An upload
 * needs a tag in every one, so each route can be found by any filter.
 */
export function untaggedCategories(categories: TagCategory[], selected: string[]): TagCategory[] {
  const tagged = new Set(selected.map(categorySlug));
  return categories.filter((category) => !tagged.has(category.slug));
}

/**
 * The `POST /routes` multipart body, built here rather than by ts-rest: ts-rest
 * JSON-encodes every non-file part, which would store a route named `"Amboli"`
 * — quotes and all — and send tags the API can't read.
 */
export function uploadRouteFormData(values: UploadRouteValues): FormData {
  const body = new FormData();
  body.append('gpx', values.gpx);
  body.append('name', values.name);
  body.append('description', values.description);
  for (const tag of values.tags) body.append('tags', tag);
  return body;
}

/** Why an upload was turned away, in words the contributor can act on. */
export function uploadErrorMessage(status: number, body: unknown): string {
  const error = errorBodySchema.safeParse(body);
  const reason = error.success ? error.data.error.message : null;

  if (status === 413) return 'This GPX file is over the 10 MB upload limit.';
  if (status === 422) {
    return reason
      ? `The route couldn't be read from this file: ${reason}.`
      : "The route couldn't be read from this file.";
  }
  if (status === 401) return 'You were signed out. Sign in again, then upload your route.';
  // 400s are fields the form should have caught; the API names which.
  if (status === 400) {
    return reason ? `The upload was turned away: ${reason}.` : 'The upload was turned away.';
  }
  // A 5xx message describes the API's own failure, not anything the contributor can fix.
  return "Something went wrong on our side and your route wasn't uploaded. Try again in a moment.";
}
