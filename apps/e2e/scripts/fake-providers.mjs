// Stands in for the routing, elevation and geocoding servers (ADR-0011, ADR-0012)
// the API calls, so a journey that plans or imports a route, or searches near a
// city, never leaves the machine. Routing draws a straight line through the
// locations; elevation is ten times the latitude; geocoding knows the cities below.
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

  if (request.method === 'GET' && url.pathname === '/geocoding/search') {
    const city = CITIES[url.searchParams.get('q') ?? ''];
    return json(city ? [city] : []);
  }

  response.statusCode = url.pathname === '/health' ? 200 : 404;
  response.end();
}).listen(port);
