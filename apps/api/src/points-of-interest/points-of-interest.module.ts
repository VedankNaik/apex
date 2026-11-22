import { Module } from '@nestjs/common';
import { OverpassPointsOfInterestProvider } from './overpass-points-of-interest.provider';
import { PointsOfInterestProvider } from './points-of-interest.provider';

@Module({
  providers: [
    {
      provide: PointsOfInterestProvider,
      useClass: OverpassPointsOfInterestProvider,
    },
  ],
  exports: [PointsOfInterestProvider],
})
export class PointsOfInterestModule {}
