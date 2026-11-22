import request from 'supertest';
import { placesContract } from '@apex/contracts';
import { GeocodingProvider } from '@api/geocoding/geocoding.provider';
import { FakeGeocodingProvider } from './support/fake-providers';
import { createTestApp, type TestContext } from './support/test-app';

describe('GET /places', () => {
  let ctx: TestContext;
  const geocoding = new FakeGeocodingProvider();

  beforeAll(async () => {
    ctx = await createTestApp({
      customize: (builder) =>
        builder.overrideProvider(GeocodingProvider).useValue(geocoding),
    });
  });

  afterAll(async () => {
    await ctx.close();
  });

  // The app keeps what it found for as long as it runs, so each test searches a city of its own.
  beforeEach(() => {
    geocoding.reset();
    geocoding.places.set('lonavala', {
      name: 'Lonavala, Mawal Subdistrict, Pune, Maharashtra, 410400, India',
      position: [73.4017, 18.7549],
    });
    geocoding.places.set('panaji', {
      name: 'Panaji, Tiswadi, North Goa, Goa, 403001, India',
      position: [73.8282, 15.499],
    });
    geocoding.places.set('mapusa', {
      name: 'Mapusa, Bardez, North Goa, Goa, 403507, India',
      position: [73.8095, 15.5915],
    });
  });

  const find = (city: string) =>
    request(ctx.app.getHttpServer()).get('/api/v1/places').query({ city });

  it('finds a city and returns its point', async () => {
    const response = await find('Lonavala');

    expect(response.status).toBe(200);
    expect(placesContract.find.responses[200].parse(response.body)).toEqual({
      data: {
        name: 'Lonavala, Mawal Subdistrict, Pune, Maharashtra, 410400, India',
        position: [73.4017, 18.7549],
      },
    });
  });

  it('asks the provider once for the same city however it is typed', async () => {
    await find('Panaji');
    const again = await find('  PANAJI ');

    expect(again.status).toBe(200);
    expect(
      placesContract.find.responses[200].parse(again.body).data.position,
    ).toEqual([73.8282, 15.499]);
    expect(geocoding.requests).toEqual(['panaji']);
  });

  it('asks the provider once when two riders search for the same city at once', async () => {
    geocoding.places.set('margao', {
      name: 'Margao, Salcete, South Goa, Goa, 403601, India',
      position: [73.9862, 15.2832],
    });
    let release!: () => void;
    geocoding.gate = new Promise((resolve) => (release = resolve));

    const both = Promise.all([find('Margao'), find('margao')]);
    // Both requests have reached the app before the provider answers either.
    await new Promise((resolve) => setTimeout(resolve, 100));
    release();
    const responses = await both;

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(geocoding.requests).toEqual(['margao']);
  });

  it('says when no city goes by the name', async () => {
    const response = await find('Atlantis');

    expect(response.status).toBe(404);
    const { error } = placesContract.find.responses[404].parse(response.body);
    expect(error.message).toBe(
      'No city called "Atlantis" was found. Check the spelling.',
    );
  });

  it('remembers a name it could not find, so a repeat does not ask again', async () => {
    await find('El Dorado');
    const again = await find('el   dorado');

    expect(again.status).toBe(404);
    placesContract.find.responses[404].parse(again.body);
    expect(geocoding.requests).toEqual(['el dorado']);
  });

  it('asks to try again when the provider fails, and does not remember the failure', async () => {
    geocoding.fail = true;
    const failed = await find('Mapusa');

    expect(failed.status).toBe(502);
    const { error } = placesContract.find.responses[502].parse(failed.body);
    expect(error.message).toBe(
      'Could not look up the city just now. Try again.',
    );

    geocoding.fail = false;
    const retried = await find('Mapusa');
    expect(retried.status).toBe(200);
    expect(
      placesContract.find.responses[200].parse(retried.body).data.position,
    ).toEqual([73.8095, 15.5915]);
  });

  it('rejects an empty city', async () => {
    const response = await find('   ');

    expect(response.status).toBe(400);
    placesContract.find.responses[400].parse(response.body);
  });
});
