import { Injectable } from '@nestjs/common';
import { PROVIDER_TIMEOUT_MS } from '@api/routing/providers';
import { isGoogleMapsHost, isShortLinkHost } from './google-maps-link';

/** The link is not one this import can read. Shown to the Member as the draw-instead message. */
export class UnreadableLinkError extends Error {}

/**
 * Turns a `maps.app.goo.gl` short link into the long link behind it. An abstract
 * class so it doubles as the Nest injection token; tests swap in a fake with
 * `overrideProvider`, so no suite touches the network.
 *
 * Throws `UnreadableLinkError` when the link leads nowhere readable; any other
 * error means the expander itself failed.
 */
export abstract class LinkExpander {
  abstract expand(shortUrl: string): Promise<string>;
}

/** Most redirects followed before the link counts as unreadable. */
const MAX_HOPS = 5;

/**
 * Follows a short link's redirects by hand, reading each `Location` without
 * requesting it, until one lands on a Google Maps page. Only Google hosts are
 * ever requested, so a pasted link can't point the server at anything else.
 */
@Injectable()
export class HttpLinkExpander extends LinkExpander {
  async expand(shortUrl: string): Promise<string> {
    let current = new URL(shortUrl);

    for (let hop = 0; hop < MAX_HOPS; hop++) {
      if (!isShortLinkHost(current.hostname)) {
        // Redirect targets are only read, never requested, so this is the end of the walk.
        if (isGoogleMapsHost(current.hostname)) return current.toString();
        throw new UnreadableLinkError();
      }

      // Only the plain https short-link host is ever requested: no other port, no credentials.
      if (
        current.protocol !== 'https:' ||
        current.port ||
        current.username ||
        current.password
      ) {
        throw new UnreadableLinkError();
      }
      const response = await fetch(current, {
        redirect: 'manual',
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      });
      const location = response.headers.get('location');
      if (response.status < 300 || response.status >= 400) {
        // A dead link answers 404; a server error is the expander's failure, not the link's.
        if (response.status >= 500) {
          throw new Error(`Link host answered ${response.status}`);
        }
        throw new UnreadableLinkError();
      }
      if (!location) throw new UnreadableLinkError();
      current = new URL(location, current);
      if (current.protocol !== 'https:') throw new UnreadableLinkError();
    }
    throw new UnreadableLinkError();
  }
}
