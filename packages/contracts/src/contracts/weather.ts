import { initContract } from '@ts-rest/core';
import {
  dataEnvelope,
  errorBodySchema,
  routeIdSchema,
  routeWeatherQuerySchema,
  routeWeatherSchema,
} from '@/schemas';

const c = initContract();

export const weatherContract = c.router({
  forRoute: {
    method: 'GET',
    path: '/routes/:id/weather',
    pathParams: routeIdSchema,
    query: routeWeatherQuerySchema,
    responses: {
      200: dataEnvelope(routeWeatherSchema),
      /** Not a date, or one outside `forecastRange()`. */
      400: errorBodySchema,
      404: errorBodySchema,
      /** The weather provider failed; try again. Weather is never made up. */
      502: errorBodySchema,
    },
    summary: "A route's forecast for one day at its start, middle and end",
  },
});
