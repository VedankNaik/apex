import { Module } from '@nestjs/common';
import { GeocodingProvider } from './geocoding.provider';
import { NominatimGeocodingProvider } from './nominatim-geocoding.provider';
import { PlacesController } from './places.controller';
import { PlacesService } from './places.service';

@Module({
  controllers: [PlacesController],
  providers: [
    { provide: GeocodingProvider, useClass: NominatimGeocodingProvider },
    PlacesService,
  ],
  exports: [GeocodingProvider],
})
export class GeocodingModule {}
