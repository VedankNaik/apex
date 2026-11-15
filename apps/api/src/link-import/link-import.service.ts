import {
  BadGatewayException,
  Injectable,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { MAX_WAYPOINTS } from '@apex/contracts';
import type { LonLat } from '@api/routing/providers';
import {
  isShortLink,
  LinkImportError,
  parseDirectionsLink,
  type LinkProblem,
} from './google-maps-link';
import { LinkExpander, UnreadableLinkError } from './link-expander';

const MESSAGES: Record<LinkProblem, string> = {
  unreadable: "Couldn't read this link, try drawing it instead.",
  'single-place':
    'This link is a single place. Paste a directions link with at least two places.',
  'too-many-places': `A route can have at most ${MAX_WAYPOINTS} places. Shorten the route or draw it instead.`,
};

/** Turns a pasted Google Maps directions link into the waypoints to route. */
@Injectable()
export class LinkImportService {
  private readonly logger = new Logger(LinkImportService.name);

  constructor(private readonly expander: LinkExpander) {}

  /**
   * The places of `link`, short links expanded first. A link that can't be
   * read is a 422 with a message the Member can act on; a failing expander is
   * a "try again" 502.
   */
  async waypoints(link: string): Promise<LonLat[]> {
    try {
      const long = isShortLink(link) ? await this.expander.expand(link) : link;
      return parseDirectionsLink(long);
    } catch (error) {
      if (error instanceof LinkImportError) {
        throw new UnprocessableEntityException(MESSAGES[error.problem]);
      }
      if (error instanceof UnreadableLinkError) {
        throw new UnprocessableEntityException(MESSAGES.unreadable);
      }
      this.logger.warn(`Link expansion failed: ${String(error)}`);
      throw new BadGatewayException(
        'Could not open this link right now. Please try again.',
      );
    }
  }
}
