import { Module } from '@nestjs/common';
import { OpenMeteoWeatherProvider } from './open-meteo-weather.provider';
import { WeatherController } from './weather.controller';
import { WeatherProvider } from './weather.provider';
import { WeatherService } from './weather.service';

@Module({
  controllers: [WeatherController],
  providers: [
    { provide: WeatherProvider, useClass: OpenMeteoWeatherProvider },
    WeatherService,
  ],
  exports: [WeatherProvider],
})
export class WeatherModule {}
