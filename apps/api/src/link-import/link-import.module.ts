import { Module } from '@nestjs/common';
import { HttpLinkExpander, LinkExpander } from './link-expander';
import { LinkImportService } from './link-import.service';

@Module({
  providers: [
    LinkImportService,
    { provide: LinkExpander, useClass: HttpLinkExpander },
  ],
  exports: [LinkImportService],
})
export class LinkImportModule {}
