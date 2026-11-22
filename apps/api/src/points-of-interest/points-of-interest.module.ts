import { Module } from '@nestjs/common';
import { OverpassPointsOfInterestProvider } from './overpass-points-of-interest.provider';
import { PointsOfInterestController } from './points-of-interest.controller';
import { PointsOfInterestProvider } from './points-of-interest.provider';
import { PointsOfInterestService } from './points-of-interest.service';

@Module({
  controllers: [PointsOfInterestController],
  providers: [
    {
      provide: PointsOfInterestProvider,
      useClass: OverpassPointsOfInterestProvider,
    },
    PointsOfInterestService,
  ],
  exports: [PointsOfInterestProvider],
})
export class PointsOfInterestModule {}
