import { Module } from '@nestjs/common';
import { OpenTopoDataElevationProvider } from './opentopodata-elevation.provider';
import { ElevationProvider, RoutingProvider } from './providers';
import { RoutingService } from './routing.service';
import { ValhallaRoutingProvider } from './valhalla-routing.provider';

@Module({
  providers: [
    RoutingService,
    { provide: RoutingProvider, useClass: ValhallaRoutingProvider },
    { provide: ElevationProvider, useClass: OpenTopoDataElevationProvider },
  ],
  exports: [RoutingService],
})
export class RoutingModule {}
