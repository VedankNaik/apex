import { Module } from '@nestjs/common';
import { GeocodingProvider } from './geocoding.provider';
import { NominatimGeocodingProvider } from './nominatim-geocoding.provider';

@Module({
  providers: [
    { provide: GeocodingProvider, useClass: NominatimGeocodingProvider },
  ],
  exports: [GeocodingProvider],
})
export class GeocodingModule {}
