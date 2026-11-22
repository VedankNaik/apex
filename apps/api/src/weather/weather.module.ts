import { Module } from '@nestjs/common';
import { OpenMeteoWeatherProvider } from './open-meteo-weather.provider';
import { WeatherProvider } from './weather.provider';

@Module({
  providers: [{ provide: WeatherProvider, useClass: OpenMeteoWeatherProvider }],
  exports: [WeatherProvider],
})
export class WeatherModule {}
