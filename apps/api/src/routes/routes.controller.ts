import {
  BadRequestException,
  Controller,
  UnprocessableEntityException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import {
  contract,
  MAX_GPX_BYTES,
  uploadRouteMetadataSchema,
  type User,
} from '@apex/contracts';
import { CurrentUser } from '@api/auth/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RoutesService } from './routes.service';

/**
 * MIME types a GPX file may arrive as (ADR-0009). Browsers don't know `.gpx`
 * and label it `application/octet-stream`, so that's let through too — the
 * label is client-claimed either way, and parsing is what rejects a non-GPX
 * file.
 */
const GPX_MIME_TYPES = new Set([
  'application/gpx+xml',
  'text/xml',
  'application/octet-stream',
]);

@Controller()
export class RoutesController {
  constructor(private readonly routesService: RoutesService) {}

  /** Public — anonymous riders browse the map without signing in. */
  @TsRestHandler(contract.routes.list)
  list() {
    return tsRestHandler(contract.routes.list, async ({ query }) => ({
      status: 200,
      body: await this.routesService.list(query),
    }));
  }

  @TsRestHandler(contract.routes.get)
  get() {
    return tsRestHandler(contract.routes.get, async ({ params }) => ({
      status: 200,
      body: { data: await this.routesService.get(params.id) },
    }));
  }

  /**
   * The guard runs before Multer, so an anonymous upload is turned away before
   * its body is read. Multer then stops reading at the size ceiling (413) and
   * refuses a non-GPX MIME type (422) before any parsing starts.
   */
  @TsRestHandler(contract.routes.create)
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('gpx', {
      limits: { fileSize: MAX_GPX_BYTES, files: 1 },
      fileFilter: (_req, file, accept) => {
        if (GPX_MIME_TYPES.has(file.mimetype)) return accept(null, true);
        accept(
          new UnprocessableEntityException(
            `Expected a GPX file, got ${file.mimetype}`,
          ),
          false,
        );
      },
    }),
  )
  create(
    @CurrentUser() user: User,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return tsRestHandler(contract.routes.create, async ({ body }) => {
      if (!file) throw new BadRequestException('A GPX file is required');

      const metadata = uploadRouteMetadataSchema.safeParse(body);
      if (!metadata.success) {
        throw new BadRequestException(
          metadata.error.issues
            .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
            .join(', '),
        );
      }

      return {
        status: 201,
        body: {
          data: await this.routesService.create(
            user.id,
            metadata.data,
            file.buffer,
          ),
        },
      };
    });
  }

  /** Signed-in only: each plan spends the shared provider quota (ADR-0011). */
  @TsRestHandler(contract.routes.plan)
  @UseGuards(JwtAuthGuard)
  plan() {
    return tsRestHandler(contract.routes.plan, async ({ body }) => ({
      status: 200,
      body: { data: await this.routesService.plan(body.waypoints) },
    }));
  }

  /** Signed-in only: an import spends the same provider quota as a plan. */
  @TsRestHandler(contract.routes.importLink)
  @UseGuards(JwtAuthGuard)
  importLink() {
    return tsRestHandler(contract.routes.importLink, async ({ body }) => ({
      status: 200,
      body: { data: await this.routesService.importLink(body.url) },
    }));
  }

  @TsRestHandler(contract.routes.delete)
  @UseGuards(JwtAuthGuard)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(contract.routes.delete, async ({ params }) => {
      await this.routesService.delete(params.id, user.id);
      return { status: 200, body: { data: { id: params.id } } };
    });
  }
}
