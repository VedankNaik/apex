// Stands in for the routing, elevation, geocoding, Points of interest and weather
// servers (ADR-0011, ADR-0012) the API calls, so no journey leaves the machine.
// Routing draws a straight line through the locations; elevation is ten times the
// latitude; geocoding knows the cities below; Overpass answers every query with
// the places below, which the API keeps only near the route asked about; every
// point's forecast is a warm, dry day.
import { createServer } from 'node:http';

const port = Number(process.argv[2]);

/** Valhalla's encoded polyline, 6 digits of precision. */
function encodePolyline(points) {
  let out = '';
  let lat = 0;
  let lon = 0;
  const write = (delta) => {
    let value = delta < 0 ? ~(delta << 1) : delta << 1;
    while (value >= 0x20) {
      out += String.fromCharCode((0x20 | (value & 0x1f)) + 63);
      value >>= 5;
    }
    out += String.fromCharCode(value + 63);
  };
  for (const [pointLon, pointLat] of points) {
    const nextLat = Math.round(pointLat * 1e6);
    const nextLon = Math.round(pointLon * 1e6);
    write(nextLat - lat);
    write(nextLon - lon);
    lat = nextLat;
    lon = nextLon;
  }
  return out;
}

function readBody(request) {
  return new Promise((resolve) => {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => resolve(body));
  });
}

/** Cities the fake geocoder finds, by the lowercase name the API searches for. */
const CITIES = {
  lonavala: {
    display_name: 'Lonavala, Mawal Subdistrict, Pune, Maharashtra, 410400, India',
    lat: '18.7549',
    lon: '73.4017',
  },
};

/** Places beside the start of the seeded Agumbe Ghat route, in Overpass's answer shape. */
const PLACES = [
  { type: 'node', lat: 13.4645, lon: 74.9862, tags: { amenity: 'fuel', name: 'Hebri Fuels' } },
  { type: 'node', lat: 13.4615, lon: 74.9871, tags: { amenity: 'fuel' } },
  {
    type: 'node',
    lat: 13.466,
    lon: 74.9895,
    tags: { amenity: 'restaurant', name: 'Udupi Bhavan' },
  },
  {
    type: 'way',
    center: { lat: 13.468, lon: 74.991 },
    tags: { tourism: 'guest_house', name: 'Ghat View Stay' },
  },
  { type: 'node', lat: 13.47, lon: 74.996, tags: { tourism: 'viewpoint', name: 'Sunset Point' } },
  { type: 'node', lat: 13.463, lon: 74.983, tags: { shop: 'tyres', name: 'Hebri Puncture Shop' } },
];

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const json = (body) => {
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify(body));
  };

  if (request.method === 'POST' && url.pathname === '/route') {
    const { locations } = JSON.parse(await readBody(request));
    const points = locations.map(({ lon, lat }) => [lon, lat]);
    const legs = points.slice(1).map((end, i) => ({ shape: encodePolyline([points[i], end]) }));
    return json({ trip: { legs } });
  }

  if (request.method === 'GET' && url.pathname === '/elevation') {
    const locations = (url.searchParams.get('locations') ?? '').split('|');
    const results = locations.map((location) => ({
      elevation: Math.round(Number(location.split(',')[0]) * 10),
    }));
    return json({ status: 'OK', results });
  }

  if (request.method === 'POST' && url.pathname === '/interpreter') {
    return json({ elements: PLACES });
  }

  if (request.method === 'GET' && url.pathname === '/forecast') {
    const count = (url.searchParams.get('latitude') ?? '').split(',').length;
    const day = {
      daily: {
        temperature_2m_min: [21],
        temperature_2m_max: [33],
        precipitation_probability_max: [20],
        precipitation_sum: [0],
        wind_speed_10m_max: [14],
      },
    };
    return json(count === 1 ? day : Array.from({ length: count }, () => day));
  }

  if (request.method === 'GET' && url.pathname === '/geocoding/search') {
    const city = CITIES[url.searchParams.get('q') ?? ''];
    return json(city ? [city] : []);
  }

  response.statusCode = url.pathname === '/health' ? 200 : 404;
  response.end();
}).listen(port);
